import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);
  private app: any = null;

  constructor(private readonly configService: ConfigService) {
    this.initFirebase();
  }

  private initFirebase() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');

    if (!projectId || !privateKey || !clientEmail) {
      this.logger.warn('Firebase credentials not configured. FCM push disabled.');
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const admin = require('firebase-admin');
      if (!admin.apps.length) {
        this.app = admin.initializeApp({
          credential: admin.credential.cert({
            projectId,
            privateKey: privateKey.replace(/\\n/g, '\n'),
            clientEmail,
          }),
        });
      } else {
        this.app = admin.apps[0];
      }
      this.logger.log('Firebase Admin initialized.');
    } catch (err) {
      this.logger.error('Failed to initialize Firebase Admin:', err);
    }
  }

  /**
   * 기기 하나에 푸시 보내기.
   * - 'sent': 보냄
   * - 'invalid': 그 기기 주소가 더는 쓸 수 없음 (앱 삭제·알림 끔 등) → 호출자가 주소를 지움
   * - 'failed': 잠깐의 오류 (네트워크 등) → 주소는 그대로 둠
   *   (예전엔 어떤 오류든 주소를 지워서, 한 번 삐끗하면 앱을 다시 열 때까지 알림이 끊겼음)
   */
  async sendToDevice(
    token: string,
    notification: { title: string; body: string; link?: string; badgeCount?: number },
  ): Promise<'sent' | 'invalid' | 'failed'> {
    if (!this.app) return 'failed';

    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const admin = require('firebase-admin');
      await admin.messaging().send({
        token,
        // notification 필드를 빼야 서비스워커가 직접 알림을 띄움 (firebase-messaging-sw.js 의 push 처리)
        data: {
          title: notification.title,
          body: notification.body,
          link: notification.link ?? '/',
          badgeCount: String(notification.badgeCount ?? 1),
        },
        webpush: {
          // 아이폰은 우선순위가 낮으면 다른 앱을 쓰는 동안 알림을 미루거나 버림 → 높음으로
          headers: { Urgency: 'high', TTL: '86400' },
          fcmOptions: {
            link: notification.link,
          },
        },
      });
      return 'sent';
    } catch (err: any) {
      if (
        err.code === 'messaging/invalid-registration-token' ||
        err.code === 'messaging/registration-token-not-registered'
      ) {
        this.logger.warn(`Expired FCM token: ${token.slice(0, 12)}…`);
        return 'invalid';
      }
      this.logger.error('FCM send error:', err);
      return 'failed';
    }
  }
}
