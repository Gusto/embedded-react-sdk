# Create translations

This command creates a new translation file following the i18n guidelines from CONTRIBUTING.md.

## Workflow

1. **Ask for inputs**:
   - Component namespace (e.g., `Employee.ManagementEmployeeList`, `Company.Locations`)
   - Component purpose/description (to help generate relevant keys)
   - High-fidelity design (optional) — a design prototype in the SDK app's design mode, design screenshots, or a link to a design file. If provided, inspect it to extract the actual copy.

2. **If a high-fidelity design is provided**:
   - Review it to identify all text content (labels, button text, headings, descriptions, etc.)
   - Use the actual copy from the design for translation values instead of placeholders
   - Generate keys based on the text found in the design

3. **Generate starter translation keys**:
   - Ask the user what type of keys they need:
     - Page with title and CTAs (common for forms/flows)
     - List/table with columns and actions
     - Custom (let user specify)
   - Generate appropriate keys based on selection

4. **Follow naming conventions**:
   - Use **camelCase** for all keys
   - Use standard suffixes:
     - `Cta` for buttons (e.g., `submitCta`, `continueCta`, `cancelCta`)
     - `Label` for field/column labels (e.g., `nameLabel`, `emailLabel`)
     - `Description` for help text (e.g., `fieldDescription`)
     - `Title` for headings (e.g., `pageTitle`, `sectionTitle`)
     - `Placeholder` for input placeholders
     - `Error` for error messages
   - Group related keys in nested objects:
     - `validations` for validation errors
     - `labels` for accessibility labels
     - `tabs` for tab labels
     - `alerts` for notifications
     - `table` for table-related text

5. **Create the file**:
   - File path: `src/i18n/en/<ComponentNamespace>.json`
   - Format as pretty JSON with 2-space indentation
   - If a design was provided: use the actual copy from it
   - Otherwise: add placeholder text values that describe the key's purpose

6. **Generate types**:
   - Run `npm run derive:i18n` to regenerate the checked-in `src/i18n/types.d.ts` (the `Translations` namespace + `Resources` map that type i18next). Commit it alongside the JSON — CI's `derive-check-i18n` check fails if it's stale.
   - A new namespace also adds a page to the browsable Translations reference (`docs/reference/Translations`); run `npm run derive` to regenerate that locally.
   - Verify no errors

7. **Provide usage instructions**:
   - Show example of `useI18n()` hook with the namespace
   - Show example of `useTranslation()` with the namespace
   - Remind to update translation values with actual copy

## Standard Templates

### Form/Page Template

```json
{
  "title": "Page or section title",
  "description": "Optional description text",
  "submitCta": "Submit button text",
  "cancelCta": "Cancel",
  "labels": {
    "fieldLabel": "Field label text"
  },
  "validations": {
    "fieldRequired": "Field is required",
    "fieldInvalid": "Field format is invalid"
  }
}
```

### List/Table Template

```json
{
  "title": "Section title",
  "addCta": "Add new item",
  "columnLabel": "Column header",
  "editCta": "Edit item",
  "deleteCta": "Delete item",
  "emptyTableTitle": "No items",
  "emptyTableDescription": "Description when empty",
  "labels": {
    "listLabel": "Accessibility label for list"
  }
}
```

### Tabs Template

```json
{
  "title": "Section title",
  "tabs": {
    "tabId1": "First tab label",
    "tabId2": "Second tab label"
  },
  "labels": {
    "tabsLabel": "Accessibility label for tabs"
  }
}
```

## Example Interactions

### With a high-fidelity design

**User**: "Create translations for Employee.ProfileForm" (with a design prototype or screenshots)

**Assistant**:

1. Inspects the design to extract the actual text content
2. Generates translation keys with the actual copy from the design
3. Creates `src/i18n/en/Employee.ProfileForm.json`
4. Runs `npm run derive:i18n`
5. Shows usage example

### Without a design

**User**: "Create translations for Employee.ProfileForm"

**Assistant**:

1. Asks: "What type of component is this?"
   - Form with fields and submit button
   - List/table with data
   - Custom
2. Generates appropriate template with placeholders
3. Creates `src/i18n/en/Employee.ProfileForm.json`
4. Runs `npm run derive:i18n`
5. Shows usage example

## Notes

- Only use snake_case for:
  - API enum values that match backend
  - i18next pluralization (e.g., `priority_one`, `priority_two`)
  - Programmatic identifiers matching APIs
- Always validate against CONTRIBUTING.md guidelines
- Remind user to replace placeholder text with actual copy
- Suggest grouping strategy for complex forms
