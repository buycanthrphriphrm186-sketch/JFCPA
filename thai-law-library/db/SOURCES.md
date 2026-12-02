# Data sources and licenses / แหล่งข้อมูลและสัญญาอนุญาต

Thai statutes are not subject to copyright (Copyright Act B.E. 2537, section 7).
This folder is compiled from:

1. **NitiBench-statute** — VISTEC / VISAI — MIT License — https://huggingface.co/datasets/VISAI-AI/nitibench-statute
2. **OCS Krisdika** — Open Law Data Thailand (source: Office of the Council of State, https://www.ocs.go.th/) — CC BY 4.0 — https://huggingface.co/datasets/Surathai21/ocs-krisdika
3. **thailaw-v1.0** — PyThaiNLP — CC0 1.0 — https://huggingface.co/datasets/pythainlp/thailaw-v1.0

Each law in `index.json.gz` records its `source` and `license`. Changes made: text cleanup
(PDF artifacts), splitting into sections, removing promulgating-act and appended amending-act
sections that collide with the main numbering, and attaching chapter headings as section names.
Not an official legal reference — verify against the Royal Gazette / Office of the Council of State.

## Structural audit (December 2026)
Automated checks across all sections; only verifiable errors were changed:
- 1,342 sections in 159 laws were hidden inside the previous section's text, because "มาตรา" and its
  number were on separate lines. They are now separate sections (only numbers missing from the law
  and lying between their neighbours were split).
- 12 sections had their suffix (ทวิ, ตรี, จัตวา, เบญจ…) left at the start of the text; the suffix is now part of the number.
- 47 "sections" were fragments of cross-reference lists or schedules (for example "มาตรา ๒๒๘ ถึงมาตรา ๒๓๒ …")
  and have been merged back into the text they came from.
- Windows-1252 quotes, dashes and apostrophes (4,103 fields) were converted to the correct characters.
- 3 entries whose source file was a "document not found" page, or held only the word "พระราชบัญญัติ",
  now say that the source has no text, instead of showing that page.
- 600 missing years were filled from the law's own title or signing line; 29 remain blank because neither states one.
Numbering gaps that the source text does not contain (278) were left as they are.
