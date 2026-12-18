// @ts-nocheck
// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');

const execAsync = util.promisify(exec);
const isWindows = process.platform === 'win32';
const lineDelimiter = isWindows ? '\r\n' : '\n';
const officialJsDebugCommand = 'extension.js-debug.createDebuggerTerminal';
const playwrightFile = /\.spec\.(js|ts)$/;
const nodeFile = /^(?!.*\.spec\.js$).*\.js$/;
const envPickerOptions = [
  { key: 'TEST_ENV', command: 'changeTestEnv', context: 'testEnvMenuValue', choices: ['cst', 'edog', 'daily', 'dxt', 'msit', 'canary1', 'canary2'] },
  { key: 'TEST_STORAGE', command: 'changeTestStorage', context: 'testStorageMenuValue', choices: ['fabricsql', 'onelake'] },
];
const envCommentOptions = [
  { suffix: 'Flag', label: 'FLAG', keys: ['FLAG'], legacyCommand: 'toggleFlagComment' },
  { suffix: 'Quickship', label: 'Quickship', keys: ['LOCAL_EXTENSION_URL', 'LOCAL_EXTENSION_NAME'], legacyCommand: 'toggleQuickship' },
  { suffix: 'Shards', label: 'SHARDS', keys: ['SHARDS'], legacyCommand: 'toggleShards' },
  { suffix: 'Tags', label: 'TAGS', keys: ['TAGS'], legacyCommand: 'toggleTags' },
];
// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed

/**
 * @param {vscode.ExtensionContext} context
 */
async function activate(context) {
  const copyFileRelativePath = vscode.commands.registerCommand(
    'copyRelativePath.Workspace',
    async function (arg1, arg2) {
      let { relativePath } = getRelativePath(arg1, arg2);
      if (!relativePath) {
        vscode.window.showWarningMessage('Select a file or folder first.');
        return;
      }
      await vscode.env.clipboard.writeText(relativePath);
      vscode.window.setStatusBarMessage('✅ Copied Relative Path', 3000);
    }
  );
  const copyDirRelativePath = vscode.commands.registerCommand(
    'copyDirRelativePath.Workspace',
    async function (arg1, arg2) {
      let { dirPath } = getRelativePath(arg1, arg2);
      if (!dirPath) {
        vscode.window.showWarningMessage('Select a file or folder first.');
        return;
      }
      await vscode.env.clipboard.writeText(dirPath);
      vscode.window.setStatusBarMessage(
        '✅ (Folder) Copied Directory Path',
        3000
      );
    }
  );

  const runExecutionScriptsDebug = vscode.commands.registerCommand(
    'oneClickRun.RunExecuteScriptsDebug',
    async function () {
      const command = getExecuteScriptCommand();
      if (!command) return;
      let fileName = getTestName();
      if (!await openJsDebugTerminalWithCwd(command)) return;
      vscode.window.setStatusBarMessage(
        `✅ (Debug) Running: ${fileName}`,
        3000
      );
    }
  );

  const runExecutionScripts = vscode.commands.registerCommand(
    'oneClickRun.RunExecuteScripts',
    async function () {
      const command = getExecuteScriptCommand();
      if (!command) return;
      let fileName = getTestName();
      await runCmdInTerminal(command);
      vscode.window.setStatusBarMessage(`✅ Running: ${fileName}`, 3000);
    }
  );

  const ExecutionScripts = vscode.commands.registerCommand(
    'oneClickRun.ExecuteScripts',
    async function (arg1, arg2) {
      const command = getExecuteScriptCommand();
      if (!command) return;
      let { isUpdated, fileName } = updateEnvWithRelativePath(arg1, arg2);
      if (isUpdated) {
        await runCmdInTerminal(command);
        vscode.window.setStatusBarMessage(`✅ Running: ${fileName}`, 3000);
      }
    }
  );
  const ExecutionScriptsInDebug = vscode.commands.registerCommand(
    'oneClickRun.ExecuteScriptsInDebug',
    async function (arg1, arg2) {
      const command = getExecuteScriptCommand();
      if (!command) return;
      let { isUpdated, fileName } = updateEnvWithRelativePath(arg1, arg2);
      if (isUpdated) {
        if (!await openJsDebugTerminalWithCwd(command)) return;
        vscode.window.setStatusBarMessage(
          `✅ (Debug) Running: ${fileName}`,
          3000
        );
      }
    }
  );
  const runWithPlaywright = vscode.commands.registerCommand(
    'oneClickRun.runWithPlaywright',
    async function (arg1, arg2) {
      const relativePath = getRunnablePath(arg1, arg2, playwrightFile, 'a Playwright .spec.js or .spec.ts file');
      if (!relativePath) return;
      await runCmdInTerminal(
        `npx playwright test ${relativePath}`,
        'Playwright Headless Terminal',
        false
      );
      vscode.window.setStatusBarMessage(`✅ Running: ${relativePath}`, 3000);
    }
  );
  const runWithPlaywrightHeaded = vscode.commands.registerCommand(
    'oneClickRun.runWithPlaywrightHeaded',
    async function (arg1, arg2) {
      const relativePath = getRunnablePath(arg1, arg2, playwrightFile, 'a Playwright .spec.js or .spec.ts file');
      if (!relativePath) return;
      await runCmdInTerminal(
        `npx playwright test ${relativePath} --headed`,
        'Playwright Headed Terminal',
        false
      );
      vscode.window.setStatusBarMessage(
        `✅ (Headed) Running: ${relativePath}`,
        3000
      );
    }
  );
  const runWithPlaywrightDebug = vscode.commands.registerCommand(
    'oneClickRun.runWithPlaywrightDebug',
    async function (arg1, arg2) {
      const relativePath = getRunnablePath(arg1, arg2, playwrightFile, 'a Playwright .spec.js or .spec.ts file');
      if (!relativePath || !await openJsDebugTerminalWithCwd(`npx playwright test ${relativePath}`)) return;
      vscode.window.setStatusBarMessage(`✅ Running: ${relativePath}`, 3000);
    }
  );
  const runWithPlaywrightDebugHeaded = vscode.commands.registerCommand(
    'oneClickRun.runWithPlaywrightDebugHeaded',
    async function (arg1, arg2) {
      const relativePath = getRunnablePath(arg1, arg2, playwrightFile, 'a Playwright .spec.js or .spec.ts file');
      if (!relativePath || !await openJsDebugTerminalWithCwd(
        `npx playwright test ${relativePath} --headed`
      )) return;
      vscode.window.setStatusBarMessage(
        `✅ (Headed) Running: ${relativePath}`,
        3000
      );
    }
  );

  const allureServe = vscode.commands.registerCommand(
    'oneClickRun.allureServe',
    async function () {
      await runCmdInTerminal(
        'allure serve allure-results',
        'Allure serve',
        false
      );
      vscode.window.setStatusBarMessage('✅ Opening allure report', 3000);
    }
  );
  const playwrightServe = vscode.commands.registerCommand(
    'oneClickRun.playwrightServe',
    async function () {
      await runCmdInTerminal(
        'npx playwright show-report',
        'Playwright serve',
        false
      );
      vscode.window.setStatusBarMessage('✅ Opening Playwright report', 3000);
    }
  );
  const allureGenerate = vscode.commands.registerCommand(
    'oneClickRun.allureGenerate',
    async function () {
      await runCmdInTerminal(
        'allure generate --single-file --clean',
        'Allure generate'
      );
      vscode.window.setStatusBarMessage('✅ Generated allure report', 3000);
    }
  );

  let setHeadlessTrue = vscode.commands.registerCommand(
    'oneClickRun.setHeadlessTrue',
    async function () {
      await updateValue('HEADLESS', true);
    }
  );
  let setHeadlessFalse = vscode.commands.registerCommand(
    'oneClickRun.setHeadlessFalse',
    async function () {
      await updateValue('HEADLESS', false);
    }
  );
  for (const { key, command, choices } of envPickerOptions) {
    const openPicker = () => pickEnvValue(key, choices);
    context.subscriptions.push(vscode.commands.registerCommand(`oneClickRun.${command}`, openPicker));
    for (const choice of choices) {
      context.subscriptions.push(vscode.commands.registerCommand(`oneClickRun.${command}.${choice}`, openPicker));
    }
  }
  for (const { suffix, label, keys, legacyCommand } of envCommentOptions) {
    context.subscriptions.push(
      vscode.commands.registerCommand(`oneClickRun.comment${suffix}`, () => updateEnvComments(label, keys, 'comment')),
      vscode.commands.registerCommand(`oneClickRun.uncomment${suffix}`, () => updateEnvComments(label, keys, 'uncomment')),
      vscode.commands.registerCommand(`oneClickRun.${legacyCommand}`, () => updateEnvComments(label, keys)),
    );
  }
  context.subscriptions.push(
    vscode.commands.registerCommand('oneClickRun.editTags', () => editEnvValue('TAGS'))
  );
  const runWithNode = vscode.commands.registerCommand(
    'oneClickRun.runWithNode',
    async function (arg1, arg2) {
      const relativePath = getRunnablePath(arg1, arg2, nodeFile, 'a non-Playwright .js file');
      if (relativePath) {
        await runCmdInTerminal(`node ${relativePath}`, 'Node Terminal', false);
        vscode.window.setStatusBarMessage(`✅ Running: ${relativePath}`, 3000);
      }
    }
  );
  const runWithNodeDebug = vscode.commands.registerCommand(
    'oneClickRun.runWithNodeDebug',
    async function (arg1, arg2) {
      const relativePath = getRunnablePath(arg1, arg2, nodeFile, 'a non-Playwright .js file');
      if (relativePath &&
          await openJsDebugTerminalWithCwd(`node ${relativePath}`)) {
        vscode.window.setStatusBarMessage(
          `✅ (Debug) Running: ${relativePath}`,
          3000
        );
      }
    }
  );
  const closeAllGitBash = vscode.commands.registerCommand(
    'oneClickRun.closeAllGitBash',
    async function () {
      if (!isWindows) {
        vscode.window.showWarningMessage('Closing Git Bash is only supported on Windows.');
        return;
      }
      try {
        await execAsync('tasklist | findstr mintty.exe');

        // If above succeeds → process exists
        await execAsync('taskkill /IM mintty.exe /F');

        vscode.window.setStatusBarMessage(`✅ Closed All GitBash`, 3000);
      } catch {
        // Process not found → silently ignore
        vscode.window.setStatusBarMessage(`ℹ️ No GitBash running`, 3000);
      }
    }
  );
  let setCDPTrue = vscode.commands.registerCommand(
    'oneClickRun.setCDPTrue',
    async function () {
      await updateValue('CDP', true);
    }
  );
  let setCDPFalse = vscode.commands.registerCommand(
    'oneClickRun.setCDPFalse',
    async function () {
      await updateValue('CDP', false);
    }
  );
  let setScreenRecorderTrue = vscode.commands.registerCommand(
    'oneClickRun.setScreenRecorderTrue',
    async function () {
      await updateValue('SCREEN_RECORDER', true);
    }
  );
  let setScreenRecorderFalse = vscode.commands.registerCommand(
    'oneClickRun.setScreenRecorderFalse',
    async function () {
      await updateValue('SCREEN_RECORDER', false);
    }
  );
  const startCDPBrowser = vscode.commands.registerCommand(
    'oneClickRun.startCDPBrowser',
    async function () {
      const browserPath = getCDPBrowserPath(readEnv());
      if (!browserPath) {
        vscode.window.showWarningMessage('Set CDP_BROWSER in the workspace .env file first.');
        return;
      }
      await runCmdInTerminal(browserPath, 'Start CDP Browser', true);
      vscode.window.setStatusBarMessage(`✅ Opening CDP Browser`, 3000);
    }
  );

  context.subscriptions.push(copyFileRelativePath);
  context.subscriptions.push(copyDirRelativePath);
  context.subscriptions.push(runExecutionScriptsDebug);
  context.subscriptions.push(runExecutionScripts);
  context.subscriptions.push(ExecutionScripts);
  context.subscriptions.push(ExecutionScriptsInDebug);
  context.subscriptions.push(allureServe);
  context.subscriptions.push(allureGenerate);
  context.subscriptions.push(runWithPlaywright);
  context.subscriptions.push(runWithPlaywrightDebug);
  context.subscriptions.push(setHeadlessTrue);
  context.subscriptions.push(setHeadlessFalse);
  context.subscriptions.push(runWithNode);
  context.subscriptions.push(runWithNodeDebug);
  context.subscriptions.push(closeAllGitBash);
  context.subscriptions.push(playwrightServe);
  context.subscriptions.push(runWithPlaywrightHeaded);
  context.subscriptions.push(runWithPlaywrightDebugHeaded);
  context.subscriptions.push(setCDPTrue);
  context.subscriptions.push(setCDPFalse);
  context.subscriptions.push(setScreenRecorderTrue);
  context.subscriptions.push(setScreenRecorderFalse);
  context.subscriptions.push(startCDPBrowser);

  watchWorkspaceContexts(context);
  if (isWindows) {
    let disposed = false;
    let timer;
    const poll = async () => {
      await updateGitBashContext();
      if (!disposed) timer = setTimeout(poll, 3000);
    };
    context.subscriptions.push({
      dispose() {
        disposed = true;
        clearTimeout(timer);
      },
    });
    void poll();
  }
}

function getRelativePath(arg1, arg2) {
  let resources;

  if (Array.isArray(arg2)) {
    resources = arg2;
  } else if (arg1) {
    resources = [arg1];
  } else if (
    vscode.window.activeTextEditor &&
    vscode.window.activeTextEditor.document.uri
  ) {
    resources = [vscode.window.activeTextEditor.document.uri];
  }

  if (!resources) return { relativePath: '', dirPath: '' };

  const relativePaths = [];
  const dirPaths = [];

  for (const resource of resources) {
    const relativePath = vscode.workspace.asRelativePath(resource, false);

    if (relativePath) {
      const normalizedPath = isWindows
        ? relativePath.replace(/\\/g, '/')
        : relativePath;

      relativePaths.push(normalizedPath);

      let dirPath = path.dirname(normalizedPath);
      if (!dirPath.endsWith('/')) {
        dirPath += '/';
      }

      dirPaths.push(dirPath);
    }
  }

  return {
    relativePath: relativePaths.join(lineDelimiter),
    dirPath: dirPaths.join(lineDelimiter),
  };
}

function updateEnvFile(testPath) {
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const envPath = path.join(workspaceRoot, '.env');

  let originalContent = '';

  if (fs.existsSync(envPath)) {
    originalContent = fs.readFileSync(envPath, 'utf8');
  }

  let updatedContent = originalContent;

  const testNameRegex = /^TESTNAME=.*$/m;

  if (testNameRegex.test(originalContent)) {
    // Replace existing TESTNAME line
    updatedContent = originalContent.replace(
      testNameRegex,
      `TESTNAME=${testPath}`
    );
  } else {
    // Append safely (preserve formatting)
    updatedContent = originalContent.trimEnd() + `\nTESTNAME=${testPath}\n`;
  }

  // 🔎 Validation: ensure nothing else changed
  const originalWithoutTestName = originalContent
    .replace(testNameRegex, '')
    .trim();
  const updatedWithoutTestName = updatedContent
    .replace(/^TESTNAME=.*$/m, '')
    .trim();

  if (originalWithoutTestName !== updatedWithoutTestName) {
    throw new Error('Unexpected modification detected in .env file');
  } else fs.writeFileSync(envPath, updatedContent, 'utf8');
  return true;
}

function updateEnvWithRelativePath(arg1, arg2) {
  const relativePath = getRunnablePath(arg1, arg2, /(\.js|\.spec\.ts)$/, 'a .js or .spec.ts file');
  if (!relativePath) return { isUpdated: false };

  let isUpdated = updateEnvFile(relativePath);
  const fileName = path.basename(relativePath);

  return { isUpdated, relativePath, fileName };
}

function getRunnablePath(arg1, arg2, pattern, description) {
  const { relativePath } = getRelativePath(arg1, arg2);
  if (!relativePath || /[\r\n]/.test(relativePath) || !pattern.test(relativePath)) {
    vscode.window.showWarningMessage(`Select one file: ${description}.`);
    return;
  }
  return relativePath;
}

async function runCmdInTerminal(
  cmd,
  terminalName = 'Execution Scripts',
  closeTerminal = true
) {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri;
  const terminal = vscode.window.createTerminal({ name: terminalName, cwd });
  terminal.show(true);
  terminal.sendText(cmd);
  if (closeTerminal) setTimeout(() => terminal.dispose(), 15000);
}

async function openJsDebugTerminalWithCwd(cmd) {
  try {
    await vscode.extensions.getExtension('ms-vscode.js-debug')?.activate();
    const folder = vscode.workspace.workspaceFolders?.[0];
    await vscode.commands.executeCommand(officialJsDebugCommand, cmd, folder, { cwd: folder?.uri.fsPath });
    return true;
  } catch (error) {
    vscode.window.showErrorMessage(`Could not open JavaScript Debug Terminal: ${error.message}`);
    return false;
  }
}

async function updateGitBashContext() {
  try {
    const { stdout } = await execAsync(
      'tasklist /FI "IMAGENAME eq mintty.exe"'
    );

    const isRunning = stdout.toLowerCase().includes('mintty.exe');

    await vscode.commands.executeCommand(
      'setContext',
      'oneClickRun.gitBashRunning',
      isRunning
    );

  } catch (err) {
    console.error('Could not check Git Bash status:', err);
  }
}

function workspacePath(name) {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder ? path.join(folder.uri.fsPath, name) : undefined;
}

function readWorkspaceFile(name) {
  const file = workspacePath(name);
  if (!file) return;
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function readEnv() {
  return readWorkspaceFile('.env') ?? '';
}

function getEnvValue(content, key) {
  const pattern = new RegExp(`^${key}[ \\t]*=[ \\t]*([^\\r\\n]*)`, 'im');
  return content.match(pattern)?.[1].trim();
}

function getTestName() {
  return getEnvValue(readEnv(), 'TESTNAME') || 'executeScripts.sh';
}

function getCDPBrowserPath(content) {
  return getEnvValue(content, 'CDP_BROWSER')?.replace(/^"|"$/g, '').trim();
}

const envAssignment = /^([\uFEFF \t]*)(#[ \t]*)?((?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=[^\r\n]*)/gm;

function findUniqueAssignments(assignments, keys) {
  const matches = assignments.filter((match) => keys.includes(match[4]));
  if (keys.every((key) => matches.filter((match) => match[4] === key).length === 1)) return matches;
}

function getCommentAction(matches) {
  return matches.some((match) => !match[2]) ? 'comment' : 'uncomment';
}

function findActiveEnvAssignment(assignments, key) {
  const matches = assignments.filter((match) => !match[2] && match[4] === key);
  if (matches.length === 1) return matches[0];
}

function readAssignmentValue(assignment) {
  return util.parseEnv(assignment[3])[assignment[4]];
}

function getEnvOptionContexts(content) {
  const assignments = [...content.matchAll(envAssignment)];
  const contexts = {
    hasTestEnv: Boolean(findActiveEnvAssignment(assignments, 'TEST_ENV')),
    hasTestStorage: Boolean(findActiveEnvAssignment(assignments, 'TEST_STORAGE')),
  };
  for (const { key, context, choices } of envPickerOptions) {
    const assignment = findActiveEnvAssignment(assignments, key);
    const current = assignment && readAssignmentValue(assignment);
    contexts[context] = !assignment ? null : choices.includes(current) ? current : 'other';
  }
  for (const { suffix, keys } of envCommentOptions) {
    const matches = findUniqueAssignments(assignments, keys);
    contexts[`commentAction${suffix}`] = matches ? getCommentAction(matches) : null;
  }
  return contexts;
}

async function updateEnvContexts(content = readEnv()) {
  const settings = [
    ['HEADLESS', 'Headless', 'headless'],
    ['CDP', 'CDP', 'cdp'],
    ['SCREEN_RECORDER', 'ScreenRecorder', 'screenRecorder'],
  ];
  await Promise.all([
    ...Object.entries(getEnvOptionContexts(content)).map(([name, value]) =>
      setContext(`oneClickRun.${name}`, value)
    ),
    setContext('oneClickRun.hasCDPBrowser', Boolean(getCDPBrowserPath(content))),
    ...settings.flatMap(([key, suffix, valueKey]) => {
      const value = getEnvValue(content, key)?.toLowerCase();
      return [
        setContext(`oneClickRun.has${suffix}`, value === 'true' || value === 'false'),
        setContext(`oneClickRun.${valueKey}Value`, value === 'true'),
      ];
    }),
  ]);
}

function getEnvPicker(content, key, choices) {
  const assignment = findActiveEnvAssignment([...content.matchAll(envAssignment)], key);
  if (!assignment) return;
  const current = readAssignmentValue(assignment);
  const currentLabel = current === undefined ? 'unreadable' : current || '(empty)';
  return {
    current,
    title: `${key} (Current: ${currentLabel})`,
    items: choices.map((choice) => ({
      label: choice,
      description: choice === current ? 'Current' : undefined,
    })),
  };
}

async function pickEnvValue(key, choices) {
  const envPath = workspacePath('.env');
  const picker = envPath && getEnvPicker(readEnv(), key, choices);
  if (!picker) {
    vscode.window.showWarningMessage(`Set ${key} in the workspace .env file first.`);
    return;
  }

  const selected = await vscode.window.showQuickPick(picker.items, {
    title: picker.title,
    placeHolder: `Select a value for ${key}`,
  });
  if (selected === undefined || selected.label === picker.current) return;

  if (workspacePath('.env') !== envPath) {
    vscode.window.showWarningMessage(`The workspace changed. Run Change ${key} again.`);
    return;
  }
  if (hasUnsavedEnvChanges(envPath)) {
    vscode.window.showWarningMessage(`Save your .env changes before changing ${key}.`);
    return;
  }

  await updateValue(key, selected.label, true);
}

function hasUnsavedEnvChanges(envPath) {
  return vscode.workspace.textDocuments.some((document) =>
    document.isDirty && document.uri.fsPath === envPath
  );
}

function setEnvLineComments(content, keys, action) {
  const matches = findUniqueAssignments([...content.matchAll(envAssignment)], keys);
  if (!matches) return;

  const commented = (action ?? getCommentAction(matches)) === 'comment';
  const updated = content.replace(envAssignment, (line, indent, comment, assignment, key) => {
    if (!keys.includes(key) || Boolean(comment) === commented) return line;
    return `${indent}${commented ? '# ' : ''}${assignment}`;
  });
  return { content: updated, commented };
}

async function updateEnvComments(label, keys, action) {
  const envPath = workspacePath('.env');
  if (!envPath) {
    vscode.window.showWarningMessage(`Open a workspace folder to edit ${label}.`);
    return;
  }
  if (hasUnsavedEnvChanges(envPath)) {
    vscode.window.showWarningMessage(`Save your .env changes before editing ${label}.`);
    return;
  }

  const content = readEnv();
  const updated = setEnvLineComments(content, keys, action);
  if (!updated) {
    await updateEnvContexts(content);
    vscode.window.showWarningMessage(`Expected one assignment per key (${keys.join(', ')}) in the workspace .env. No changes were made.`);
    return;
  }

  const changed = updated.content !== content;
  if (changed) fs.writeFileSync(envPath, updated.content, 'utf8');
  await updateEnvContexts(updated.content);
  vscode.window.setStatusBarMessage(
    `${label} ${changed ? '' : 'already '}${updated.commented ? 'commented out' : 'uncommented'}`,
    3000
  );
}

const rawAssignmentValue = /^((?:export[ \t]+)?[A-Za-z_][A-Za-z0-9_]*[ \t]*=[ \t]*)(.*?)[ \t]*$/;

function getEditableEnvValue(content, key) {
  const assignment = findUniqueAssignments([...content.matchAll(envAssignment)], [key])?.[0];
  if (!assignment) return;
  return { assignment, value: assignment[3].match(rawAssignmentValue)[2], commented: Boolean(assignment[2]) };
}

function setEnvRawValue(content, key, value) {
  const target = getEditableEnvValue(content, key);
  if (!target) return;
  const { assignment } = target;
  const [, prefix] = assignment[3].match(rawAssignmentValue);
  const line = `${assignment[1]}${assignment[2] ?? ''}${prefix}${value}`;
  return content.slice(0, assignment.index) + line + content.slice(assignment.index + assignment[0].length);
}

async function editEnvValue(key) {
  const envPath = workspacePath('.env');
  const target = envPath && getEditableEnvValue(readEnv(), key);
  if (!target) {
    vscode.window.showWarningMessage(`Expected one ${key} assignment in the workspace .env file.`);
    return;
  }

  const currentLabel = target.value || '(empty)';
  const value = await vscode.window.showInputBox({
    title: `Edit ${key} (Current: ${currentLabel}${target.commented ? ', commented' : ''})`,
    prompt: `Enter a new value for ${key}. Current: ${currentLabel}`,
    value: target.value,
    validateInput: (input) => /[\r\n]/.test(input) ? 'The value must be a single line.' : undefined,
  });
  if (value === undefined || value === target.value) return;

  if (workspacePath('.env') !== envPath) {
    vscode.window.showWarningMessage(`The workspace changed. Run Edit ${key} again.`);
    return;
  }
  if (hasUnsavedEnvChanges(envPath)) {
    vscode.window.showWarningMessage(`Save your .env changes before editing ${key}.`);
    return;
  }

  const content = readEnv();
  const updated = setEnvRawValue(content, key, value);
  if (updated === undefined) {
    await updateEnvContexts(content);
    vscode.window.showWarningMessage(`Expected one ${key} assignment in the workspace .env file. No changes were made.`);
    return;
  }
  if (updated !== content) fs.writeFileSync(envPath, updated, 'utf8');
  await updateEnvContexts(updated);
  vscode.window.setStatusBarMessage(`✅ ${key} set to ${value || '(empty)'}`, 3000);
}

function hasPickerKey(content, key) {
  const options = getEnvOptionContexts(content);
  return key === 'TEST_ENV' ? options.hasTestEnv : options.hasTestStorage;
}

async function updateValue(key, value, matchCase = false) {
  const envPath = workspacePath('.env');
  const content = readEnv();
  const pattern = matchCase
    ? new RegExp(`^([\\uFEFF \\t]*(?:export[ \\t]+)?${key}[ \\t]*=[ \\t]*)[^\\r\\n]*`, 'm')
    : new RegExp(`^(${key}[ \\t]*=[ \\t]*)[^\\r\\n]*`, 'im');
  if (!envPath || !pattern.test(content) || (matchCase && !hasPickerKey(content, key))) {
    vscode.window.showWarningMessage(`Set ${key} in the workspace .env file first.`);
    return;
  }

  const updated = content.replace(pattern, (_, prefix) => `${prefix}${value}`);
  if (updated !== content) fs.writeFileSync(envPath, updated, 'utf8');
  await updateEnvContexts(updated);
  vscode.window.setStatusBarMessage(`✅ ${key} set to ${value}`, 3000);
}

function workspaceStat(name) {
  const entry = workspacePath(name);
  return entry ? fs.statSync(entry, { throwIfNoEntry: false }) : undefined;
}

function findExecuteScript() {
  return ['executeScripts.sh', path.join('tests', 'executeScripts.sh')]
    .find((name) => workspaceStat(name)?.isFile());
}

function getExecuteScriptCommand() {
  const script = findExecuteScript();
  if (script) return `.${path.sep}${script}`;
  vscode.window.showWarningMessage('No executeScripts.sh found in the workspace root or tests folder.');
}

function updatePlaywrightDetection() {
  const content = readWorkspaceFile('package.json');
  let detected = false;
  if (content !== undefined) {
    try {
      const pkg = JSON.parse(content);
      detected = [pkg?.dependencies, pkg?.devDependencies].some(
        (deps) => deps?.['@playwright/test'] || deps?.playwright
      );
    } catch (error) {
      console.warn('Could not detect Playwright from the workspace package.json:', error.message);
    }
  }
  return setContext('workspace.hasPlaywright', detected);
}

function setContext(key, value) {
  return vscode.commands.executeCommand('setContext', key, value);
}

function watchWorkspaceContexts(context) {
  const checks = [
    ['.env', () => updateEnvContexts()],
    ['package.json', updatePlaywrightDetection],
    ['{executeScripts.sh,tests/executeScripts.sh}', () =>
      setContext('oneClickRun.hasExecuteScript', Boolean(findExecuteScript()))],
    ['allure-results', () =>
      setContext('oneClickRun.hasAllureResults', Boolean(workspaceStat('allure-results')?.isDirectory()))],
    ['playwright-report', () =>
      setContext('oneClickRun.hasPlaywrightResults', Boolean(workspaceStat('playwright-report')?.isDirectory()))],
  ];
  let watchers = [];
  const dispose = () => {
    for (const watcher of watchers) watcher.dispose();
    watchers = [];
  };
  const attach = () => {
    dispose();
    const root = vscode.workspace.workspaceFolders?.[0];
    for (const [pattern, check] of checks) {
      const refresh = async () => {
        try {
          await check();
        } catch (error) {
          console.error(`Could not refresh OneClickRun options for ${pattern}:`, error);
        }
      };
      if (root) {
        const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(root, pattern));
        watcher.onDidCreate(refresh);
        watcher.onDidChange(refresh);
        watcher.onDidDelete(refresh);
        watchers.push(watcher);
      }
      void refresh();
    }
  };

  context.subscriptions.push({ dispose }, vscode.workspace.onDidChangeWorkspaceFolders(attach));
  attach();
}
function deactivate() {}

module.exports = {
  activate,
  deactivate,
  getEnvOptionContexts,
  getEnvPicker,
  setEnvLineComments,
  setEnvRawValue,
};
