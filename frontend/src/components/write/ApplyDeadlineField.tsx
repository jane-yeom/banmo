'use client';

import { toYmd } from '@/lib/audition';

/** 외부 지원 공고의 "원문 접수 마감" (선택). 적으면 그날이 지나면 자동 마감 */
export default function ApplyDeadlineField({ id, value, onChange }: {
  id: string; value: string; onChange: (v: string) => void;
}) {
  return (
    <div style={{ marginTop: 14 }}>
      <label htmlFor={id} style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
        원문 접수 마감 <span style={{ fontWeight: 500, color: '#9CA3AF' }}>(선택)</span>
      </label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          id={id}
          type="date"
          value={value}
          min={toYmd(new Date())}
          onChange={(e) => onChange(e.target.value)}
          style={{
            flex: 1, minWidth: 0, height: 46, padding: '0 14px',
            border: '1.5px solid #EAEBEC', borderRadius: 12,
            fontSize: 15, outline: 'none', boxSizing: 'border-box', background: '#fff', color: value ? '#171719' : '#9CA3AF',
          }}
        />
        {value && (
          <button
            type="button" onClick={() => onChange('')}
            style={{ height: 46, padding: '0 14px', borderRadius: 12, border: '1.5px solid #EAEBEC', background: '#fff', fontSize: 14, color: '#46474C', cursor: 'pointer', flexShrink: 0 }}
          >
            지우기
          </button>
        )}
      </div>
      <p style={{ fontSize: 12, color: '#9CA3AF', marginTop: 6, lineHeight: 1.5 }}>
        원문에 적힌 접수 마감일을 넣으면 그날이 지나면 반모에서도 자동으로 마감돼요.
      </p>
    </div>
  );
}
