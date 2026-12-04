importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyAiZnlQUFy3cDkISfJkc8s1GRIUSrpxb5g',
  authDomain: 'banmo-eb05c.firebaseapp.com',
  projectId: 'banmo-eb05c',
  storageBucket: 'banmo-eb05c.firebasestorage.app',
  messagingSenderId: '579533449070',
  appId: '1:579533449070:web:f149e0e9eeabdf50cbc37f',
});

const messaging = firebase.messaging();

// ── 푸시 받기 ───────────────────────────────────────────────
// Firebase 기본 처리(onBackgroundMessage)는 '보이는 반모 화면'이 있으면 알림을 띄우지 않고 그 화면에 넘김.
// 그런데 다른 앱으로 넘어가도 휴대폰(특히 아이폰)이 반모 화면을 아직 '보임'으로 알려 주는 경우가 있어
// 알림이 통째로 사라졌음. 그래서 푸시는 직접 받고, 화면이 알려 준 '지금 보고 있음'일 때만 건너뜀.
let appVisible = false; // 서비스워커가 새로 켜지면 모름 → 알림을 띄우는 쪽으로
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'APP_VISIBILITY') appVisible = !!event.data.visible;
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (e) { payload = {}; }
  // 서버는 data만 보냄 (notification 필드 없음)
  const data = payload.data || {};
  const title = data.title || (payload.notification && payload.notification.title) || '반모 알림';
  const body = data.body || (payload.notification && payload.notification.body) || '';
  const link = data.link || '/';
  const badgeCount = parseInt(data.badgeCount || '1', 10);

  event.waitUntil((async () => {
    // 앱 아이콘 배지 숫자 (iOS Safari 16.4+, Chrome/Edge)
    if (self.navigator && self.navigator.setAppBadge) {
      self.navigator.setAppBadge(badgeCount).catch(() => {});
    }
    // 반모를 지금 실제로 보고 있으면 화면 안 알림(토스트)이 알려 주므로 휴대폰 알림은 생략
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const viewing = appVisible && list.some((c) => c.visibilityState === 'visible' && c.focused);
    if (viewing) return;
    await self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png', // 단색 마스크 아이콘 (Android 상단 바)
      data: { link },
      vibrate: [200, 100, 200],
    });
  })());
});

// 알림을 누르면: 열려 있는 반모 화면이 있으면 그 화면을 그 주소로, 없으면 새로 열기
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || '/';
  event.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = list.find((c) => 'focus' in c);
    if (win) {
      await win.focus();
      if ('navigate' in win) return win.navigate(link).catch(() => clients.openWindow(link));
      return;
    }
    return clients.openWindow(link);
  })());
});
