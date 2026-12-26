"""Build checked-in image variants and font subsets.

Requires Pillow 11.3 or newer, fonttools and Brotli. Original media and font subsets remain
available for full-size viewing, future content imports and fallback glyphs.
Normal production builds consume the checked-in outputs without Python.
"""

import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageOps
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont


# Page photos that are copied or were resized by hand, and the largest source
# there is for each. Portraits and gallery photos are handled separately.
PAGE_PHOTOS = {
    "pp_8-960.webp": "pp_8-960.webp",
    "pp_6b-960.webp": "pp_6b-960.webp",
    "project-1-1080.webp": "project-1.jpg",
    "park-city-1080.webp": "park-city.jpg",
    "service-1-840.webp": "service-1.webp",
    "service-2-840.webp": "service-2.webp",
    "service-3-840.webp": "service-3.webp",
    "service-4.webp": "service-4.webp",
}
# The platform cards show these under a dark overlay, so they can be small.
PLATFORM_PHOTOS = {
    "platform-website": "park-city.jpg",
    "platform-hr": "office.webp",
    "platform-contract": "service-2.webp",
}
# English, German and French letters plus every Vietnamese vowel and tone mark.
# Characters used by the page text are added to these.
LATIN_RANGES = (
    "U+20-7E,U+A0-FF,U+102-103,U+110-111,U+128-129,U+152-153,U+168-169,U+1A0-1A1,"
    "U+1AF-1B0,U+300-303,U+306,U+309,U+323,U+1EA0-1EF9,U+2010-2015,U+2018-201E,"
    "U+2020-2022,U+2026,U+2030,U+2032-2033,U+2039-203A,U+20AB-20AC,U+2122,U+2212"
)


def source_path(root, url):
    path = (root / "public" / url.lstrip("/")).resolve()
    if not path.is_relative_to((root / "public").resolve()):
        raise ValueError(f"Asset outside public directory: {url}")
    return path


def webp(image, destination, quality):
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, "WEBP", quality=quality, method=6)


def avif(image, webp_destination, quality=50):
    """Write the smaller copy that src/components/Photo.jsx looks for beside a WebP."""
    image.save(webp_destination.with_suffix(".avif"), "AVIF", quality=quality, speed=4)


def unicode_ranges(points):
    ordered = sorted(points)
    if not ordered:
        return ""
    ranges = []
    start = end = ordered[0]
    for point in ordered[1:]:
        if point == end + 1:
            end = point
        else:
            ranges.append(f"U+{start:X}" if start == end else f"U+{start:X}-{end:X}")
            start = end = point
    ranges.append(f"U+{start:X}" if start == end else f"U+{start:X}-{end:X}")
    return ",".join(ranges)


def parse_ranges(value):
    points = set()
    for interval in value.split(","):
        bounds = interval.strip().upper().removeprefix("U+").split("-")
        start = int(bounds[0], 16)
        end = int(bounds[-1], 16)
        points.update(range(start, end + 1))
    return points


def optimize_images(root, data):
    portraits = {}
    galleries = {}
    for locale in data["locales"].values():
        for person in locale["people"]:
            original_url = person.get("originalPhoto", person["photo"])
            original = source_path(root, original_url)
            stem = original.stem
            photo_url = f"/media/{stem}-profile.webp"
            avatar_url = f"/media/{stem}-avatar-96.webp"
            avatar2x_url = f"/media/{stem}-avatar-144.webp"
            if original_url not in portraits:
                with Image.open(original) as source:
                    image = ImageOps.exif_transpose(source).convert("RGBA")
                    webp(image, source_path(root, photo_url), quality=88)
                    avif(image, source_path(root, photo_url))
                    for size, url in [(96, avatar_url), (144, avatar2x_url)]:
                        # Matches the hero's object-fit:cover; object-position:top.
                        avatar = ImageOps.fit(image, (size, size), Image.Resampling.LANCZOS, centering=(0.5, 0))
                        webp(avatar, source_path(root, url), quality=88)
                portraits[original_url] = {
                    "original": original.stat().st_size,
                    "profile": source_path(root, photo_url).stat().st_size,
                    "avatar96": source_path(root, avatar_url).stat().st_size,
                    "avatar144": source_path(root, avatar2x_url).stat().st_size,
                }
            person.update(photo=photo_url, avatar=avatar_url, avatar2x=avatar2x_url, originalPhoto=original_url)
        for group in locale["valuesGallery"]["groups"]:
            for item in group:
                original_url = item.get("fullImage", item["image"])
                original = source_path(root, original_url)
                # Existing 960px WebPs are already suitable previews.
                preview_url = original_url if original.suffix.lower() == ".webp" else f"/media/{original.stem}-preview.webp"
                full_url = original_url if preview_url == original_url else f"/media/{original.stem}-full.webp"
                if original_url not in galleries:
                    with Image.open(original) as source:
                        image = ImageOps.exif_transpose(source).convert("RGB")
                        if preview_url != original_url:
                            webp(image, source_path(root, full_url), quality=80)
                            image.thumbnail((960, 960), Image.Resampling.LANCZOS)
                            webp(image, source_path(root, preview_url), quality=76)
                        avif(image, source_path(root, preview_url))
                    galleries[original_url] = {
                        "original": original.stat().st_size,
                        "preview": source_path(root, preview_url).stat().st_size,
                    }
                item.update(image=preview_url, fullImage=original_url)
                if full_url != original_url:
                    item["fullImageWebp"] = full_url
    return {"portraits": portraits, "galleries": galleries}


def optimize_logo(root):
    # The same 128px logo in 256 colours looks identical and is a quarter of the size.
    media = root / "public/media"
    destination = media / "original-logo-128.png"
    with Image.open(media / "original-logo.png") as source:
        image = source.convert("RGBA")
        image.thumbnail((128, 128), Image.Resampling.LANCZOS)
        image.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(destination, "PNG", optimize=True)
    return destination.stat().st_size


def optimize_page_photos(root):
    media = root / "public/media"
    for name, original in PAGE_PHOTOS.items():
        with Image.open(media / name) as shown, Image.open(media / original) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            if image.size != shown.size:
                image = image.resize(shown.size, Image.Resampling.LANCZOS)
            avif(image, media / name)
    for name, original in PLATFORM_PHOTOS.items():
        with Image.open(media / original) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            image.thumbnail((640, 640), Image.Resampling.LANCZOS)
            webp(image, media / f"{name}.webp", quality=60)
            avif(image, media / f"{name}.webp", quality=38)
    return {
        name: (media / name).with_suffix(".avif").stat().st_size
        for name in [*PAGE_PHOTOS, *(f"{name}.webp" for name in PLATFORM_PHOTOS)]
    }


def optimize_latin_fonts(root, text):
    required = parse_ranges(LATIN_RANGES) | {ord(character) for character in text}
    statistics = {}
    for weight in ("regular", "medium", "semibold", "bold"):
        source = source_path(root, f"/fonts/archivo-{weight}.woff2")
        destination = source_path(root, f"/fonts/landing/archivo-{weight}.woff2")
        # Keep the original timestamp, so an unchanged font gives an unchanged file.
        with TTFont(source, recalcTimestamp=False) as font:
            keep = required.intersection(font.getBestCmap())
            options = Options()
            options.layout_features = ["*"]
            subsetter = Subsetter(options=options)
            subsetter.populate(unicodes=keep)
            subsetter.subset(font)
            font.flavor = "woff2"
            destination.parent.mkdir(parents=True, exist_ok=True)
            font.save(destination)
        with TTFont(destination) as verification:
            if not keep.issubset(verification.getBestCmap()):
                raise ValueError(f"Missing glyphs after subsetting {source.name}")
        statistics[weight] = {"originalBytes": source.stat().st_size, "subsetBytes": destination.stat().st_size}
    return statistics


def optimize_cjk_fonts(root, specification):
    statistics = {}
    for locale, family in [("ja", "Noto Sans JP"), ("ko", "Noto Sans KR")]:
        base = specification["cssBase"][locale]
        faces = re.findall(r"@font-face\s*\{[^}]+\}", base)
        generated = []
        required = {ord(character) for character in specification["corpora"][locale]}
        original_coverage = set()
        generated_coverage = set()
        original_bytes = generated_bytes = count = 0
        for rule in faces:
            url = re.search(r'url\(["\']?([^"\')]+)', rule).group(1)
            declared = parse_ranges(re.search(r"unicode-range:\s*([^;]+)", rule).group(1))
            source = source_path(root, url)
            with TTFont(source, recalcTimestamp=False) as font:
                available = set(font.getBestCmap()).intersection(declared)
                original_coverage.update(available)
                keep = required.intersection(available)
                if not keep:
                    continue
                options = Options()
                subsetter = Subsetter(options=options)
                subsetter.populate(unicodes=keep)
                subsetter.subset(font)
                font.flavor = "woff2"
                destination_url = f"/fonts/landing/{source.name}"
                destination = source_path(root, destination_url)
                destination.parent.mkdir(parents=True, exist_ok=True)
                font.save(destination)
            with TTFont(destination) as verification:
                covered = set(verification.getBestCmap())
                if not keep.issubset(covered):
                    raise ValueError(f"Missing glyphs after subsetting {source.name}")
                if "fvar" not in verification or not any(axis.axisTag == "wght" for axis in verification["fvar"].axes):
                    raise ValueError(f"Lost variable weights in {source.name}")
                generated_coverage.update(covered)
            # Later same-family faces take precedence for the known page text;
            # untouched original rules still cover all other existing glyphs.
            generated.append(
                f'@font-face{{font-family:"{family}";font-style:normal;font-weight:300 900;'
                f'font-display:swap;src:url("{destination_url}") format("woff2");'
                f'unicode-range:{unicode_ranges(keep)}}}'
            )
            original_bytes += source.stat().st_size
            generated_bytes += destination.stat().st_size
            count += 1
        expected = required.intersection(original_coverage)
        if not expected.issubset(generated_coverage):
            raise ValueError(f"Page glyph coverage incomplete for {locale}")
        statistics[locale] = {"originalBytes": original_bytes, "subsetBytes": generated_bytes, "files": count, "coveredPageCodepoints": len(expected)}
        (root / f"src/cjk-{locale}.css").write_text(
            base + "\n\n" + specification["generatedMarker"] + "\n" + "\n".join(generated) + "\n"
        )
    return statistics


def main():
    specification = json.loads(Path(sys.argv[1]).read_text())
    root = Path(specification["root"])
    data = specification["data"]
    statistics = optimize_images(root, data)
    statistics["logoBytes"] = optimize_logo(root)
    statistics["pagePhotos"] = optimize_page_photos(root)
    statistics["fonts"] = {
        "latin": optimize_latin_fonts(root, specification["corpora"]["latin"]),
        **optimize_cjk_fonts(root, specification),
    }
    Path(sys.argv[2]).write_text(json.dumps({"data": data, "statistics": statistics}, ensure_ascii=False))


if __name__ == "__main__":
    main()
