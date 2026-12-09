# Regulations

## What it is for
A library of laws and regulations shared by all projects, and the list of regulations that apply to the open project. The texts are saved with their read date. The page is also a block in the Sources list.

## What you do here
1. **Regulations (library):** a row shows the title, category (law, MK / LBN, LVS, EU), the read date and the number of paragraphs. A click opens the text in the view. Built-in acts are marked **built in**.
2. **Add from likumi.lv:** paste an address `https://likumi.lv/ta/id/…`, pick a category and press the button. **Add your own file** adds a paid LVS / EN / ISO standard or another act you hold as a PDF, DOCX or TXT file.
3. **↻** reads an act again from likumi.lv; if the text changed, the new version is saved, the old one stays alongside, and the row shows **changed**. **✕** removes an act from the library (the files stay in the library folder).
4. **Applicable regulations:** each row is **applies**, **unknown** or **does not apply**, with the reason and the act's own point. The list follows the *confirmed* profile facts: Type of construction, Type of use, Building group, Stages in the contract. A proposed but unconfirmed fact gives "unknown".
5. For a law missing from the library press **Load from likumi.lv**. For a paid standard the app links to the **LVS catalogue** but does not download it; **Add PDF** adds the one you already have.
6. **Show not applicable (N)** lists the acts that do not apply.

## What the agent does here
- `search_law` searches the library and returns paragraphs verbatim with the address and read date; the agent must cite them, not retell them as law.
- The skill `/norms-start` checks the profile facts, the list rows and the library. Adding an act waits for your click; re-reading an act already added the agent may do itself.
- The agent reads the "Applicable regulations" list and sees which fact is missing.

## Good to know
- The office compiled the list by hand, not a model; each row quotes the act itself, and the app checks the quote against the saved text (**quote verified** / **quote not found**; the latter means the act may have been amended).
- At the bottom the page names the regulations not evaluated yet; the compile date is shown above the list.
- The app never downloads paid LVS, EN and ISO standards.
