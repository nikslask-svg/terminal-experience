import re, os

base = os.path.dirname(os.path.abspath(__file__))

# Read CSS files
with open(os.path.join(base, 'styles/colors_and_type.css')) as f:
    colors_css = f.read()
with open(os.path.join(base, 'styles/app.css')) as f:
    app_css = f.read()
app_css = re.sub(r"@import url\([^)]+\);\s*", "", app_css)

# Read JSX files in order — each gets its own <script> block to avoid scope clashes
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

script_blocks = []
for f in jsx_order:
    with open(os.path.join(base, f)) as fh:
        code = fh.read()
    
    # Patch useTweaks in tweaks-panel.jsx to return { values, set } object
    # because app.jsx destructures it as: const { values, set } = useTweaks(...)
    if f == 'components/tweaks-panel.jsx':
        code = code.replace(
            """function useTweaks(defaults) {
  const [values, setValues] = React.useState(defaults);
  const setTweak = React.useCallback((key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    window.parent.postMessage({ type: '__edit_mode_set_keys', edits: { [key]: val } }, '*');
  }, []);
  return [values, setTweak];
}""",
            """function useTweaks(defaults) {
  const [values, setValues] = React.useState(defaults);
  const set = React.useCallback((updates) => {
    setValues((prev) => ({ ...prev, ...updates }));
    window.parent.postMessage({ type: '__edit_mode_set_keys', edits: updates }, '*');
  }, []);
  return { values, set };
}"""
        )
    
    script_blocks.append(f'  <script type="text/babel">\n// ─── {f} ───\n{code}\n  </script>')

all_scripts = "\n".join(script_blocks)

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
{all_scripts}
</body>
</html>
'''

out = os.path.join(base, 'Viva Terminal Simulator (bundled).html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print(f"Written: {out}")
print(f"Size: {len(html):,} bytes")
