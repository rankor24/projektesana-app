# BIS Project Upload Workflow

Sources checked 2026-06-25:

- BIS rokasgramata, "Ka pievienot buvniecibas lieta buvprojekta saturu?": https://bis.gov.lv/bisp/lv/help/ka-pievienot-buvniecibas-lieta-buvprojekta-saturu
- BIS rokasgramata, "Vairaku lapu augshupielades iespeja pie buvprojekta dalas": https://bis.gov.lv/bisp/lv/help/vairaku-lapu-augsupielades-iespeja-pie-buvprojekta-dalas
- BIS rokasgramata, "Detalizeto rasejumu pievienosana vai lapas jaunas revizijas pievienosana": https://bis.gov.lv/bisp/lv/help/detalizeto-rasejumu-pievienosana-vai-lapas-jaunas-revizijas-pievienosana
- BIS rokasgramata, "Ka apstiprinat buvprojekta dalu saturu?": https://bis.gov.lv/bisp/lv/help/ka-apstiprinat-buvprojekta-dalu-saturu
- BIS rokasgramata, "Buvprojekta modela (BIM) pievienosana": https://bis.gov.lv/bisp/lv/help/buvprojekta-modela-pievienosana
- BIS rokasgramata, "Buvprojekta modela piesaistisana pie iesnieguma": https://bis.gov.lv/bisp/lv/help/buvprojekta-modela-piesaistisana-pie-iesnieguma
- BIS rokasgramata, "Informativi bridinajumi par Buvprojekta modeli": https://bis.gov.lv/bisp/lv/help/informativi-bridinajumi-par-buvprojekta-modeli

## Add Project Content

BIS supports two ways to add Buvprojekts part content:

1. Add one sheet with `+ Pievienot lapu`.
2. Use bulk upload with `Augshupieladet buvprojekta datnes`.

Bulk upload is unavailable until at least one project part/section exists. For a single sheet, required fields include revision and attached document files; title, mark, and original number may be optional in the manual, but should be filled when the project convention requires them.

## ZIP Bulk Upload

Use the action `Augshupieladet buvprojekta datnes`, usually above project content on the right side. In the upload dialog:

1. Select the target Buvprojekts part.
2. Select the action:
   - `Pievienot dalai`
   - `Parrakstit esosas lapas`
3. Select the naming format:
   - `NUMURS_MARKA_REVIZIJA_LAPAS NOSAUKUMS(_ORIGINALNUMURS)`
   - `NUMURS-MARKA-REVIZIJA-LAPAS NOSAUKUMS(-ORIGINALNUMURS)`
4. Add the prepared ZIP file.
5. BIS imports ZIP contents and fills fields from each filename.
6. If fields are blank, check whether the chosen format and filenames match; otherwise fill fields manually.
7. Press `Saglabat` only after verifying the import. Refresh the page if saved content is not visible.
8. Repeat for each target part.

Practical rule: keep files directly at ZIP root unless the current BIS dialog explicitly supports nested folders. The manual says to archive the prepared files in a ZIP; it does not describe nested folder import.

## Revision Workflow

For a new sheet revision:

1. Open the construction case.
2. Go to `Buvprojekts`.
3. Choose the project section/part.
4. Use the part menu and select `Atvert labosanai`.
5. On the sheet to be revised, use `Pievienot lapu` to create the next revision.
6. Fill required data and attach the file.
7. The flag meaning "Buvprojekta lapas revizija iespaido buvniecibas projekta buves datus" is not selected by default; select it only when the revision affects building data.

## Approval

After all sheets are added to a part, the part can be approved by the section leader if one is set. The action is available under the part menu as `Apstiprinat`. Depending on case and role, BIS may require a specialist certificate and sphere. If a part has a separate leader, both the part leader and Buvprojekta vaditajs may need to approve.

## BIM Model

In `Buvprojekts` -> `Buvprojekta modelis`, use `Augshupieladet buvprojekta modeli`.

Prerequisites and constraints:

- A BIM model can be added when at least one project documentation section is approved.
- Upload one `.ifc` file per model upload.
- Fill required fields `Modela nosaukums` and `Versija`.
- Select one or more approved project sections represented by the model.
- Buvprojekta vaditajs or assistant can select all approved parts and can mark the model as applying to all parts as a combined model.
- Large `.ifc` uploads can take longer. Wait for visible success/error.

When creating a relevant submission, the `Buvprojekta modelis` step can show current approved models linked to the selected documentation sections. To include the model, mark `Iesniegt Buvprojekta modeli` after checking the model name, version, linked sections, and approvals.

Warning logic: if a linked project documentation section is approved after the model, BIS can warn that the model may be outdated. Re-check whether the latest .ifc must be uploaded before submitting or before exploitation-stage actions.
