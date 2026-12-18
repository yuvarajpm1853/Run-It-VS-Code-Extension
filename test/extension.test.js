const assert = require('assert');

const vscode = require('vscode');
const { setEnvLineComments, setEnvRawValue, getEnvOptionContexts, getEnvPicker } = require('../extension');

suite('Extension Test Suite', () => {
	test('shows and marks the saved TEST_ENV and TEST_STORAGE picker choices', () => {
		const content = '# TEST_ENV=cst\r\nexport TEST_ENV = "daily" # local\r\nTEST_STORAGE=onelake\r\n';
		const env = getEnvPicker(content, 'TEST_ENV', ['cst', 'daily']);
		assert.strictEqual(env.title, 'TEST_ENV (Current: daily)');
		assert.deepStrictEqual(env.items.filter(item => item.description === 'Current').map(item => item.label), ['daily']);
		const storage = getEnvPicker(content, 'TEST_STORAGE', ['fabricsql', 'onelake']);
		assert.strictEqual(storage.title, 'TEST_STORAGE (Current: onelake)');
		assert.deepStrictEqual(storage.items.filter(item => item.description === 'Current').map(item => item.label), ['onelake']);
	});

	test('shows a saved picker value even when it is not a listed choice', () => {
		const picker = getEnvPicker('TEST_STORAGE=custom\n', 'TEST_STORAGE', ['fabricsql', 'onelake']);
		assert.strictEqual(picker.title, 'TEST_STORAGE (Current: custom)');
		assert.ok(picker.items.every(item => item.description !== 'Current'));
	});

	test('Playwright rejects a selected file that is not a spec', async () => {
		const terminals = vscode.window.terminals.length;
		await vscode.commands.executeCommand(
			'oneClickRun.runWithPlaywright',
			vscode.Uri.file('not-a-spec.js')
		);
		assert.strictEqual(vscode.window.terminals.length, terminals);
	});

	test('Playwright does not run the suite when selection is empty', async () => {
		const terminals = vscode.window.terminals.length;
		await vscode.commands.executeCommand('oneClickRun.runWithPlaywright', undefined, []);
		assert.strictEqual(vscode.window.terminals.length, terminals);
	});

	test('comments and uncomments FLAG without changing its value, other keys, or CRLF line endings', () => {
		const active = 'TEST_ENV=cst\r\n  FLAG = "sample # value" # keep\r\nOTHER_FLAG=1';
		const disabled = setEnvLineComments(active, ['FLAG'], 'comment');
		assert.deepStrictEqual(disabled, {
			content: 'TEST_ENV=cst\r\n  # FLAG = "sample # value" # keep\r\nOTHER_FLAG=1',
			commented: true,
		});
		assert.deepStrictEqual(setEnvLineComments(disabled.content, ['FLAG'], 'uncomment'), {
			content: active,
			commented: false,
		});
	});

	test('uncomments a FLAG line without a space after the comment marker', () => {
		assert.deepStrictEqual(setEnvLineComments('#FLAG=', ['FLAG'], 'uncomment'), {
			content: 'FLAG=',
			commented: false,
		});
	});

	test('cannot comment FLAG if the assignment is missing or duplicated', () => {
		assert.strictEqual(setEnvLineComments('OTHER_FLAG=1\n# FLAG is optional\n', ['FLAG'], 'comment'), undefined);
		assert.strictEqual(setEnvLineComments('FLAG=one\n# FLAG=two\n', ['FLAG'], 'comment'), undefined);
	});

	test('shows only the applicable current-value or comment label for each environment option', async () => {
		const { menus, commands } = require('../package.json').contributes;
		const manifest = require('../package.json');
		await vscode.extensions.getExtension(`${manifest.publisher}.${manifest.name}`).activate();
		const registered = await vscode.commands.getCommands();
		const visible = (content, location) => {
			const options = getEnvOptionContexts(content);
			return menus[location].flatMap(({ command, when }) => {
				if (!/^oneClickRun\.(changeTest|comment|uncomment|toggle)/.test(command)) return [];
				const item = commands.find(item => item.command === command);
				const [key, value = true] = when.replace('oneClickRun.', '').split(' == ');
				if (options[key] !== value) return [];
				const [enabledKey, enabledValue = true] = item.enablement.replace('oneClickRun.', '').split(' == ');
				assert.strictEqual(options[enabledKey], enabledValue);
				assert.ok(registered.includes(command));
				return [item.title];
			}).sort();
		};
		for (const location of ['editor/context', 'commandPalette']) {
			assert.deepStrictEqual(visible('', location), []);
			assert.deepStrictEqual(visible('# TEST_ENV=cst\nOTHER_TAGS=x\nLOCAL_EXTENSION_URL=a', location), []);
			assert.deepStrictEqual(visible('TEST_STORAGE=onelake\n#SHARDS=2\nFLAG=1', location),
				['Change TEST_STORAGE (onelake)', 'Comment FLAG', 'Uncomment SHARDS']);
			assert.deepStrictEqual(visible('TEST_ENV=daily\n# TAGS=x\n# LOCAL_EXTENSION_NAME=n\nLOCAL_EXTENSION_URL=a', location),
				['Change TEST_ENV (daily)', 'Comment Quickship', 'Uncomment TAGS']);
			assert.deepStrictEqual(visible('TEST_ENV=custom\nTEST_STORAGE=\n', location),
				['Change TEST_ENV', 'Change TEST_STORAGE']);
			for (const value of ['cst', 'edog', 'daily', 'dxt', 'msit', 'canary1', 'canary2']) {
				assert.deepStrictEqual(visible(`export TEST_ENV="${value}" # saved\nTEST_STORAGE=fabricsql`, location),
					[`Change TEST_ENV (${value})`, 'Change TEST_STORAGE (fabricsql)']);
			}
			assert.deepStrictEqual(visible('# FLAG=1\nSHARDS=2\nTAGS=x\n# LOCAL_EXTENSION_NAME=n\n# LOCAL_EXTENSION_URL=a', location),
				['Comment SHARDS', 'Comment TAGS', 'Uncomment FLAG', 'Uncomment Quickship']);
			assert.deepStrictEqual(visible('FLAG=1\n# FLAG=2\n# TEST_STORAGE=a', location), []);
		}
	});

	const quickshipKeys = ['LOCAL_EXTENSION_URL', 'LOCAL_EXTENSION_NAME'];

	test('comments and uncomments both Quickship assignments without changing their values or neighboring lines', () => {
		const enabled = 'LOCAL_EXTENSION_URL=http://localhost:4301\r\nFLAG=1\r\nLOCAL_EXTENSION_NAME=planning';
		const disabled = '# LOCAL_EXTENSION_URL=http://localhost:4301\r\nFLAG=1\r\n# LOCAL_EXTENSION_NAME=planning';
		assert.deepStrictEqual(setEnvLineComments(enabled, quickshipKeys, 'comment'), { content: disabled, commented: true });
		assert.deepStrictEqual(setEnvLineComments(disabled, quickshipKeys, 'uncomment'), { content: enabled, commented: false });
		assert.deepStrictEqual(setEnvLineComments(disabled, quickshipKeys, 'comment'), { content: disabled, commented: true });
		assert.deepStrictEqual(setEnvLineComments(enabled, quickshipKeys, 'uncomment'), { content: enabled, commented: false });
	});

	test('comments the active Quickship line when the pair is mixed', () => {
		const mixed = '#LOCAL_EXTENSION_NAME=planning\nLOCAL_EXTENSION_URL=http://localhost:4301\n';
		assert.deepStrictEqual(setEnvLineComments(mixed, quickshipKeys, 'comment'), {
			content: '#LOCAL_EXTENSION_NAME=planning\n# LOCAL_EXTENSION_URL=http://localhost:4301\n',
			commented: true,
		});
	});

	test('does not partially comment the Quickship pair if a key is missing or duplicated', () => {
		assert.strictEqual(setEnvLineComments('LOCAL_EXTENSION_NAME=planning\n', quickshipKeys, 'comment'), undefined);
		assert.strictEqual(setEnvLineComments('LOCAL_EXTENSION_URL=a\n# LOCAL_EXTENSION_URL=b\nLOCAL_EXTENSION_NAME=planning\n', quickshipKeys, 'comment'), undefined);
	});

	test('registers the comment and uncomment editor commands', async () => {
		const manifest = require('../package.json');
		const extension = vscode.extensions.getExtension(`${manifest.publisher}.${manifest.name}`);
		await extension.activate();
		const commands = await vscode.commands.getCommands();
		const menu = manifest.contributes.menus['editor/context'];
		for (const suffix of ['Flag', 'Quickship', 'Shards', 'Tags']) {
			for (const action of ['comment', 'uncomment']) {
				const command = `oneClickRun.${action}${suffix}`;
				assert.ok(commands.includes(command), `${command} is registered`);
				assert.ok(menu.some((item) => item.command === command), `${command} is in the editor menu`);
			}
		}
	});

	test('comments SHARDS and uncomments TAGS independently without changing their values', () => {
		const original = 'SHARDS=2\n# TAGS="@smoke @daily"\n';
		assert.deepStrictEqual(setEnvLineComments(original, ['SHARDS'], 'comment'), {
			content: '# SHARDS=2\n# TAGS="@smoke @daily"\n',
			commented: true,
		});
		assert.deepStrictEqual(setEnvLineComments(original, ['TAGS'], 'uncomment'), {
			content: 'SHARDS=2\nTAGS="@smoke @daily"\n',
			commented: false,
		});
	});

	test('edits only the TAGS value, preserving comment state, prefix, and other lines', () => {
		assert.strictEqual(
			setEnvRawValue('SHARDS=2\r\n# export TAGS = "@smoke"\r\nOTHER=1', 'TAGS', '"@daily @p1"'),
			'SHARDS=2\r\n# export TAGS = "@daily @p1"\r\nOTHER=1'
		);
		assert.strictEqual(setEnvRawValue('TAGS=a\n# TAGS=b\n', 'TAGS', 'c'), undefined);
		assert.strictEqual(setEnvRawValue('OTHER_TAGS=a\n', 'TAGS', 'c'), undefined);
	});
});
