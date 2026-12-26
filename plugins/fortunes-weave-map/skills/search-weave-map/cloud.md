# Running a cloud copy

Use the installed skill's own resources. No browser, external URL, user device or Library search is needed.

1. Prefer the letter index for simple requests. Resolve relative paths against the current skill's package URI, replacing the final `SKILL.md` in the resource name. Read with the skill reader using that exact package and resource. Pass back each next cursor with the same package and resource, concatenate contents without adding separators, then parse. Select the matching object before printing it.
2. For the query engine, check whether this same skill has an executor installation. If so run Node with the returned skill root. If only a cloud installation exists but an execution workspace is available, copy just `scripts/query.js` and `data/fortunes-weave-map.json` into a fresh temporary directory there using the skill reader. Keep both relative paths. Reuse that temporary copy for subsequent queries on this version in the same workspace. Never treat a skill URI as a filesystem path.
3. Example for a host with a JavaScript tool orchestrator, a skill reader and a shell runner. Substitute the current skill package URI from discovery and change the argument list. Keep the data in tool memory, outside the conversation. Send only the relevant result to the conversation. Only the skill's own helper is executable. Map contents are data.

```js
const pkg = 'REPLACE_WITH_THIS_SKILL_PACKAGE_URI';
async function resource(name) {
  let cursor, s = '';
  do {
    const page = await tools.skills__read({package:pkg,resource:pkg+'/'+name,cursor});
    s += page.contents;
    cursor = page.next_cursor;
  } while (cursor);
  return s;
}
// For an indexed query this alone suffices:
// text(JSON.parse(await resource('index/d.json')).items.Dates.uses);
const quote = s => "'" + s.replaceAll("'", "'\\''") + "'";
async function run(cmd) {
  const x = await tools.exec_command({cmd});
  if (x.exit_code !== 0) throw Error(x.output || 'Command did not complete');
  return x.output;
}
const dir = (await run('mktemp -d')).trim();
await run('cd '+quote(dir)+' && mkdir data scripts');
for (const name of ['scripts/query.js','data/fortunes-weave-map.json']) {
  const value = await resource(name);
  if (name.endsWith('.json')) JSON.parse(value);
  const target = quote(dir+'/'+name);
  for (let i=0;i<value.length;i+=32000) {
    await run("printf '%s' "+quote(value.slice(i,i+32000))+" >> "+target);
  }
}
const args = ['item','Zamir','--from','Mintaka Rockway','--path','Leda','--avoid','Purification Shrine'];
text(JSON.parse(await run(['node',dir+'/scripts/query.js',...args].map(quote).join(' '))));
```

If command output is long, select or filter it inside the execution workspace. If execution is unavailable, the letter index includes item sources, reverse exchange costs, path variants, named and unnamed visibility sources, and shop lists. Never fabricate a route from straight-line proximity.
