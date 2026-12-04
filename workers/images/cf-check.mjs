// Kiểm tra số liệu Cloudflare Web Analytics bằng đúng các truy vấn Worker dùng (không cần đăng nhập dashboard).
// Chạy trong Terminal:  node workers/images/cf-check.mjs
// Token nhập ẩn (không hiện trên màn hình, không lưu). Chỉ in kết quả từng phần — không in token.
import readline from 'node:readline';
import { collectAnalytics } from './src/analytics.js';

const ask = (question, hidden) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? question : '');
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });

const env = {
  CF_API_TOKEN: process.env.CF_API_TOKEN || (await ask('Dán API token (ẩn): ', true)),
  CF_ACCOUNT_ID: process.env.CF_ACCOUNT_ID || (await ask('Account ID: ')),
  CF_WA_SITE_TAG: process.env.CF_WA_SITE_TAG || '',
};

const body = await collectAnalytics(env, 7);
const sections = ['totals', 'daily', 'countries', 'paths', 'referrers', 'devices', 'browsers', 'os', 'vitals.lcp', 'vitals.inp', 'vitals.cls', 'vitals.fcp'];
for (const name of sections) {
  const error = body.errors[name];
  const value = name.startsWith('vitals.') ? body.vitals[name.slice(7)] : body[name];
  const summary = Array.isArray(value) ? `${value.length} dòng` : JSON.stringify(value);
  console.log(`${error ? '✗' : '✓'} ${name.padEnd(11)} ${error ?? summary}`);
}

// Có phần lỗi → in tên trường thật của schema để sửa src/analytics.js.
if (Object.keys(body.errors).length) {
  const gql = async (query, variables) =>
    (
      await fetch('https://api.cloudflare.com/client/v4/graphql', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
      })
    ).json();
  const TYPE = 'query($n: String!) { __type(name: $n) { fields { name type { name ofType { name ofType { name ofType { name } } } } } } }';
  const typeName = (t) => t?.name || typeName(t?.ofType);
  const fieldsOf = async (n) => (await gql(TYPE, { n })).data?.__type?.fields ?? [];
  console.log('\n--- Schema (gửi phần này cho Claude để sửa tên trường) ---');
  for (const node of (await fieldsOf('account')).filter((f) => /^rum.*AdaptiveGroups$/.test(f.name))) {
    console.log(`\n${node.name}`);
    for (const part of await fieldsOf(typeName(node.type))) {
      const inner = await fieldsOf(typeName(part.type));
      console.log(`  ${part.name}${inner.length ? `: ${inner.map((f) => f.name).join(', ')}` : ''}`);
    }
  }
}
