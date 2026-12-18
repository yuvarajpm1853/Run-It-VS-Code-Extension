## Overview

RunIt (OneClickRun) is a Visual Studio Code extension that streamlines running test scripts (.js) via executeScripts & Playwright, manages Allure report generation and serving, and enables quick copying of relative paths.

## Features

- Run or debug `.js` and `.spec.ts` files using `executeScripts.sh` in the workspace root or `tests/`
- Generate and serve Allure reports with one click
- Run tests with Playwright (auto-detects Playwright in your workspace)
- Copy relative file paths directly from the context menu
- Context menu and editor integration for quick access
- Customizable keybindings for all major actions
- Conditional menus and shortcuts: Playwright requires a `.spec.js` or `.spec.ts` file and a Playwright dependency in the workspace `package.json`. Node.js actions are for other `.js` files.
- The CDP Browser action appears when `CDP_BROWSER` is set in the workspace `.env`. Close All Git Bash is available only on Windows while Git Bash is running.
- The editor menu and Command Palette show environment options only when the workspace root `.env` contains the required assignments. Save manual edits to refresh the options. Commented assignments count for comment actions, but not for value pickers.
- Choose **Change TEST_ENV** to set an existing `TEST_ENV` to `cst`, `edog`, `daily`, `dxt`, `msit`, `canary1`, or `canary2`.
- In the same menu, choose **Change TEST_STORAGE** to set `TEST_STORAGE` to `fabricsql` or `onelake` in the workspace root `.env`.
- When the saved value matches a choice, the editor menu and Command Palette include it in the label (for example, **Change TEST_ENV (daily)**). Both pickers also show the saved value before you switch.
- For `FLAG`, `SHARDS`, and `TAGS`, choose **Comment** when the line is active or **Uncomment** when it's commented out. The value is preserved.
- **Edit TAGS Value** opens an input box pre-filled with the current `TAGS` value (also shown in its title). It's available when `.env` has exactly one `TAGS` line, active or commented, and keeps the line's comment state.
- **Comment Quickship** appears when either `LOCAL_EXTENSION_URL` or `LOCAL_EXTENSION_NAME` is active. **Uncomment Quickship** appears when both are commented out. The action updates both lines together without changing their values, and both keys must exist exactly once.
- Status messages for script execution and reporting

## Keybindings

| Keybinding      | Action                               |
| --------------- | ------------------------------------ |
| Shift + Alt + X | Run via `executeScripts.sh`          |
| Shift + Alt + D | Run via `executeScripts.sh` (Debug)  |
| Shift + Alt + T | Trigger `executeScripts.sh`          |
| Shift + Alt + Y | Trigger `executeScripts.sh` (Debug)  |
| Shift + Alt + C | Copy relative path                   |
| Shift + Alt + S | Serve Allure report                  |
| Shift + Alt + G | Generate Allure report               |
| Shift + Alt + P | Run with Playwright (Headed)         |
| Shift + Alt + O | Run with Playwright (Headed + Debug) |
| Shift + Alt + H | Toggle Playwright headless mode      |
| Shift + Alt + N | Run with Node.js                     |
| Shift + Alt + M | Run with Node.js (Debug)             |
| Shift + Alt + W | Close all Git Bash                   |

## Images
<img width="1074" height="740" alt="image" src="https://github.com/user-attachments/assets/a056a79e-04b2-4b82-8a18-4bde0d99908e" />
<img width="1057" height="726" alt="image" src="https://github.com/user-attachments/assets/e5ffc0c3-ba71-4838-b471-9493e99cb89c" />

## Status Message
<img width="1054" height="726" alt="image" src="https://github.com/user-attachments/assets/baae6846-e1e2-43f0-84c0-73ec8a815d37" />

