/* Chỉ báo đang tải toàn trang: đếm fetch đang chờ (supabase-js cũng dùng fetch).
   Thanh mảnh trên đỉnh hiện sau 150ms (không nháy với phản hồi nhanh), thêm nhãn "Đang tải…" sau 600ms.
   Tải ngầm thì bỏ qua: fetch(url, { priority: 'low' }); làm mới token đăng nhập cũng bỏ qua. */
let count = 0;
let root: HTMLElement | undefined;
let barTimer = 0;
let pillTimer = 0;

const setState = (state: string) => {
  if (!root) return;
  root.dataset.state = state;
  (root.lastChild as HTMLElement).textContent = state === 'pill' ? 'Đang tải…' : '';
};

const update = (delta: number) => {
  count += delta;
  if (count > 0) {
    if (barTimer || root?.dataset.state) return;
    barTimer = window.setTimeout(() => setState('bar'), 150);
    pillTimer = window.setTimeout(() => setState('pill'), 600);
  } else {
    clearTimeout(barTimer);
    clearTimeout(pillTimer);
    barTimer = pillTimer = 0;
    setState('');
  }
};

export function installLoadingIndicator() {
  root = document.createElement('div');
  root.className = 'net-load';
  root.setAttribute('aria-live', 'polite');
  root.innerHTML = '<span class="net-load__bar"></span><span class="net-load__pill"></span>';
  document.body.append(root);
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const quiet = init?.priority === 'low' || String(input instanceof Request ? input.url : input).includes('grant_type=refresh_token');
    const request = nativeFetch(input, init);
    if (!quiet) {
      update(1);
      const done = () => update(-1);
      request.then(done, done);
    }
    return request;
  };
}
