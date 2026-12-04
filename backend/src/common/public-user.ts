import { User } from '../users/user.entity';

/** 본인·운영진 외에는 보여 주면 안 되는 개인정보 */
const PRIVATE_FIELDS = [
  'kakaoId', 'kakaoNickname', 'kakaoEmail', 'kakaoProfileImage',
  'email', 'phone', 'username', 'loginType',
  'verificationDoc', 'verificationNote', 'banReason',
] as const;

/** 다른 사람에게 보낼 사용자 정보에서 개인정보를 뺀다 (원본은 그대로 둠) */
export function publicUser<T extends Partial<User> | null | undefined>(user: T): T {
  if (!user) return user;
  const copy = Object.assign(Object.create(Object.getPrototypeOf(user)), user);
  for (const f of PRIVATE_FIELDS) delete copy[f];
  return copy;
}
