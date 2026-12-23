"""Build the static pages and original slide routes from the local inventory."""
import hashlib
import json
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[1]
inventory = json.loads((root / "inventory.json").read_text())
base = inventory["base"]
groups = inventory["groups"]


def url(page):
    return (base + page["sourcePath"].lstrip("/")).rstrip("/") + "/"


def write(path, html):
    directory = root / path.removeprefix(base)
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "index.html").write_text(html)


def link(page, current):
    selected = ' aria-current="page"' if page is current else ""
    return f'<a href="{url(page)}"{selected}>{escape(page["label"])}</a>'


def navigation(current):
    items = []
    for group in groups:
        children = "\n          ".join(link(g, current) for g in group["galleries"])
        active = ' current' if current in group["galleries"] else ''
        items.append(f'''      <div class="folder{active}">
        {link(group, current)}
        <div class="submenu">
          {children}
        </div>
      </div>''')
    return "\n".join(items)


def image(work, alt, priority):
    loading = 'fetchpriority="high"' if priority else 'loading="lazy"'
    return (f'<img src="{base}{work["file"]}" width="{work["width"]}" height="{work["height"]}" '
            f'alt="{escape(alt)}" {loading} draggable="false">')


def covers(group):
    for index, gallery in enumerate(group["galleries"]):
        cover = gallery["cover"]
        first = gallery["works"][0]
        assert first["file"] == cover["file"]
        group_name, name = map(escape, cover["label"].split(" / "))
        yield f'''    <a class="cover" data-tone="{cover["tone"]}" href="{url(gallery)}">
      {image(first, cover["alt"], index == 0)}
      <span class="label"><span>{group_name} / </span>{name}</span>
    </a>'''


def artworks(gallery):
    for index, work in enumerate(gallery["works"]):
        slug = work["slug"]
        assert index + 1 == work["position"]
        assert hashlib.sha256((root / work["file"]).read_bytes()).hexdigest() == work["sha256"]
        # GitHub Pages serves directories. A fragment also works without JavaScript.
        target = url(gallery) + "#" + slug
        write(url(gallery) + slug, f'''<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>{escape(gallery["title"])}</title>
<meta http-equiv="refresh" content="0;url={target}">
<a href="{target}">{escape(gallery["label"])}, artwork {index+1}</a>
</html>
''')
        yield f'''    <figure id="{slug}" data-tone="{work["tone"]}">
      <a class="picture" href="#{slug}" aria-label="View artwork {index+1}">
        {image(work, work["alt"], index == 0)}
      </a>
      <button class="expand" aria-label="Enlarge artwork {index+1}">+</button>
      <figcaption>
        <div class="title">{escape(work["title"])}</div>
        <div class="description">{work["captionHtml"]}</div>
      </figcaption>
    </figure>'''


def page_html(page):
    landing = "galleries" in page
    slides = "\n".join(covers(page) if landing else artworks(page))
    style = ""
    if not landing:
        widest = max(w["width"] / w["height"] for w in page["works"])
        style = f' style="--widest: {widest:.6f}"'
    tone = page["galleries"][0]["cover"]["tone"] if landing else "light"
    first = page["galleries"][0]["cover"] if landing else page["works"][0]
    return f'''<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(page["title"])}</title>
  <link rel="canonical" href="https://andrewyu.co{url(page)}">
  <meta property="og:image" content="https://andrewyu.co{base}{first["file"]}">
  <link rel="icon" href="{base}favicon.webp">
  <link rel="stylesheet" href="{base}portfolio.css">
  <script defer src="{base}portfolio.js"></script>
</head>
<body class="{"landing" if landing else "gallery"}" data-tone="{tone}">
  <header>
    <div class="brand">
      <h1><a href="{base}">ANDREWYU.ART</a></h1>
      <div class="tagline">pursuing an aesthetic</div>
    </div>
    <button class="menu" aria-controls="navigation" aria-expanded="false" aria-label="Menu"></button>
    <nav id="navigation" aria-label="Portfolio">
{navigation(page)}
    </nav>
  </header>
  <main aria-label="{escape(page["label"])}"{style}>
{slides}
  </main>
  <button class="arrow previous" aria-label="Previous"></button>
  <button class="arrow next" aria-label="Next"></button>
</body>
</html>
'''


if __name__ == "__main__":
    for section in groups:
        for page in [section, *section["galleries"]]:
            write(url(page), page_html(page))
