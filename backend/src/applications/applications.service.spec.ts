import { ApplicationsService } from './applications.service';
import { ApplicationStatus } from './application.entity';

function setup(initial: Partial<{ status: ApplicationStatus; acceptedAt: Date | null }> = {}) {
  const app: any = {
    id: 'a1', applicantId: 'pianist', postId: 'p1', status: ApplicationStatus.PENDING, acceptedAt: null,
    post: { authorId: 'owner', title: '독주회 반주' }, ...initial,
  };
  const appRepo = { findOne: jest.fn(async () => app), save: jest.fn(async (d: any) => d) };
  const trust = { applyEvent: jest.fn(async () => undefined) };
  const notify = { sendApplicationStatusNotification: jest.fn(async () => undefined) };
  const service = new ApplicationsService(appRepo as any, {} as any, {} as any, trust as any, notify as any);
  return { service, app, trust, notify };
}

describe('ApplicationsService.updateStatus', () => {
  it('처음 채택하면 두 사람 모두 신뢰점수를 받고 알림이 간다', async () => {
    const { service, app, trust, notify } = setup();
    await service.updateStatus('owner', 'a1', ApplicationStatus.ACCEPTED);
    expect(app.acceptedAt).toBeInstanceOf(Date);
    expect(trust.applyEvent).toHaveBeenCalledTimes(2);
    expect(notify.sendApplicationStatusNotification).toHaveBeenCalledTimes(1);
  });

  it('이미 채택된 지원을 다시 채택해도 점수·알림이 또 생기지 않는다', async () => {
    const { service, trust, notify } = setup({ status: ApplicationStatus.ACCEPTED, acceptedAt: new Date() });
    await service.updateStatus('owner', 'a1', ApplicationStatus.ACCEPTED);
    expect(trust.applyEvent).not.toHaveBeenCalled();
    expect(notify.sendApplicationStatusNotification).not.toHaveBeenCalled();
  });

  it('채택 → 거절 → 다시 채택해도 점수는 처음 한 번뿐', async () => {
    const { service, trust } = setup({ status: ApplicationStatus.REJECTED, acceptedAt: new Date() });
    await service.updateStatus('owner', 'a1', ApplicationStatus.ACCEPTED);
    expect(trust.applyEvent).not.toHaveBeenCalled();
  });
});
