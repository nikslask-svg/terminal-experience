import re, os

base = os.path.dirname(os.path.abspath(__file__))

# Read CSS files
with open(os.path.join(base, 'styles/colors_and_type.css')) as f:
    colors_css = f.read()
with open(os.path.join(base, 'styles/app.css')) as f:
    app_css = f.read()
# Remove the @import line from app.css since we inline colors_and_type
app_css = re.sub(r"@import url\([^)]+\);\s*", "", app_css)

# Read JSX files in order
jsx_order = [
    'components/tweaks-panel.jsx',
    'components/icons.jsx',
    'components/data.jsx',
    'components/components.jsx',
    'components/screens_intro.jsx',
    'components/screens_primary.jsx',
    'components/screens_more.jsx',
    'components/app.jsx',
]
jsx_blocks = []
for f in jsx_order:
    with open(os.path.join(base, f)) as fh:
        jsx_blocks.append(f"// ─── {f} ───\n{fh.read()}")

all_jsx = "\n\n".join(jsx_blocks)

html = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=1024" />
  <title>Viva Terminal · Simulator</title>
  <style>
{colors_css}

{app_css}
  </style>
  <script src="https://unpkg.com/react@18.3.1/umd/react.development.js" crossorigin="anonymous"></script>
  <script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js" crossorigin="anonymous"></script>
  <script src="https://unpkg.com/@babel/standalone@7.29.0/babel.min.js" crossorigin="anonymous"></script>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
{all_jsx}
  </script>
</body>
</html>
'''

out = os.path.join(base, 'Viva Terminal Simulator (bundled).html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print(f"Bundled file written: {out}")
print(f"Size: {len(html):,} bytes")
