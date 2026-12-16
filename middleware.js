// 비밀번호로만 열리게 한다 — 화면과 자료 주소(/api/data) 모두 이 문을 거친다.
// 비밀번호 값은 코드에 없고 Vercel 환경변수 DASHBOARD_PASSWORD 에만 있다. 값이 없으면 아무에게도 열지 않는다.
// /api/data 도 같은 쿠키를 한 번 더 확인한다 (api/data.js) — 둘의 쿠키 계산이 같아야 한다.
export const config = { matcher: '/:path*' };

const COOKIE = 'kc_auth';

async function tokenOf(pw) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('koreacu-dashboard'));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function page(msg, status) {
  const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>이수 현황</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f6f8;font-family:"Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:#1f1e1b}
form{background:#fff;border:1px solid #e1e4ea;border-radius:12px;padding:28px;width:min(340px,90vw);box-sizing:border-box}h1{font-size:18px;margin:0 0 6px}p{color:#5f6572;font-size:14px;margin:0 0 16px}
input{width:100%;box-sizing:border-box;font:inherit;padding:10px 11px;border:1px solid #cfd4dd;border-radius:8px}button{margin-top:12px;width:100%;font:inherit;padding:10px;border:0;border-radius:8px;background:#1f1e1b;color:#fff;cursor:pointer}.e{color:#c4362b}</style></head>
<body><form method="POST" action="/__login"><h1>주제별 이수 현황</h1><p class="${msg ? 'e' : ''}">${msg || '안내받은 비밀번호를 입력해 주세요.'}</p>
<input type="password" name="pw" autocomplete="current-password" autofocus aria-label="비밀번호"><button type="submit">들어가기</button></form></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

export default async function middleware(request) {
  const pw = process.env.DASHBOARD_PASSWORD;
  if (!pw) return page('아직 비밀번호가 설정되지 않았어요. 풀리캠퍼스 담당자에게 알려 주세요.', 503);
  const token = await tokenOf(pw);
  const url = new URL(request.url);

  if (url.pathname === '/__login' && request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    if (!form || String(form.get('pw') || '').trim() !== pw) return page('비밀번호가 맞지 않아요. 다시 입력해 주세요.', 401);
    return new Response(null, {
      status: 303,
      headers: { location: '/', 'cache-control': 'no-store', 'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` },
    });
  }

  const got = ((request.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`)) || [])[1];
  if (got === token) return; // 통과 — 원래 화면·자료를 보여 준다
  return page('', 401);
}
