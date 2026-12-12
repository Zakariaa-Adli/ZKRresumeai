# Formatting reference

All renderers share the same `TemplateTheme` data, so a template chosen in the
browser preview produces the same layout in PDF and DOCX.

| Template | Layout | Accent | Best for |
|---|---|---|---|
| `modern` | band header | blue `#2563eb` | General-purpose, scannable CVs |
| `corporate` | classic left masthead | slate `#1e293b` | Traditional industries, ATS-friendly structure |
| `elegant` | centered serif masthead | crimson `#9f1239` | Academic, legal, senior applications |
| `creative` | left sidebar | purple `#a21caf` | Design and portfolio-led roles |
| `executive` | dense serif | green `#047857` | Senior leaders with long histories |
| `minimal` | sparse, no rules | slate `#475569` | One-page, typography-led resumes |

Choose one template; the CLI accepts `--template <id>` for `pdf` and `docx`.
`normalize ... --format document` shows the theme id and the normalized blocks
that the renderer will draw.

## PDF

- US Letter, 612 × 792 points; per-template margins.
- Text wrapping, bullet hanging indents and conservative section keep-together
  create automatic page breaks. Long resumes may place a final section on page 2.
- Noto Sans / Noto Serif are embedded subsetted; Noto Sans Arabic and Hebrew
  are subsetted for RTL runs. Arabic uses local presentation-form shaping and a
  simplified bidi reversal, sufficient for resumes.
- Chinese text causes the full Noto Sans SC face to be embedded (about 11 MB
  output); subsetting that face dropped glyphs in real PDF viewers.
- Characters with no available glyph are replaced with U+FFFD/`?` and reported
  as a warning on stderr. DOCX has no such limitation.
- Fixed creation/modification dates make output byte-for-byte deterministic.

## DOCX

- Real Word heading styles, bullet lists and right-aligned date tab stops.
- Paragraphs containing Arabic/Hebrew set `bidirectional` and `rightToLeft`;
  Word performs the shaping natively, so the original Unicode is preserved.
- Template accent colours and heading rules are mapped to Word formatting.

## Fonts

Fonts ship in `public/fonts/` under the SIL Open Font License (see `LICENSE`).
The CLI resolves them in this order: `--fonts`, `ZKR_RESUME_FONTS` in the skill
wrapper (or `ZKR_FONT_DIR` in the engine), `assets/fonts` in the package,
`public/fonts` in the repository, then `public/fonts` in the current directory.
For a standalone copy of the skill, copy the Noto `.ttf` files into
`assets/fonts` or set the environment variable.
