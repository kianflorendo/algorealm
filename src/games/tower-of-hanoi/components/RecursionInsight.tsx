
type RecursionInsightProps = {
  diskCount: number;
};

export default function RecursionInsight({
  diskCount,
}: RecursionInsightProps) {
  const minimumMoves = 2 ** diskCount - 1;

  const steps = diskCount <= 1 ? [1] : [diskCount, diskCount - 1, 1];

  return (
    <section
      className="energy-recursion-insight"
      aria-label="Recursion insight"
      style={{
        border: '1px solid #65456f',
        borderRadius: 12,
        padding: '14px 16px',
        background: 'rgba(20, 10, 36, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        marginTop: 18,
      }}
    >
      <h3
        style={{
          margin: 0,
          color: '#63e7c9',
          fontSize: 13,
          letterSpacing: '0.06em',
          lineHeight: 1.3,
        }}
      >
        ◈ RECURSION INSIGHT
      </h3>

      <p
        style={{
          margin: 0,
          fontSize: 13,
          lineHeight: 1.5,
        }}
      >
        {diskCount <= 1
          ? 'Base case: a single disk moves directly to the destination peg.'
          : `Break the puzzle into smaller problems. To move ${diskCount} disks, first move ${diskCount - 1} out of the way.`}
      </p>

      <div
        style={{
          background: 'rgba(12, 7, 25, 0.6)',
          borderRadius: 8,
          padding: '12px 8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'nowrap',
          }}
        >
          {steps.map((count, index) => (
            <div
              key={index}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                minWidth: 0,
              }}
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  style={{
                    color: '#63e7c9',
                    fontSize: 14,
                    flexShrink: 0,
                  }}
                >
                  →
                </span>
              )}

              <span
                style={{
                  background: '#563179',
                  padding: '6px 8px',
                  borderRadius: 6,
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                  textAlign: 'center',
                }}
              >
                {count} {count === 1 ? 'disk' : 'disks'}
              </span>
            </div>
          ))}
        </div>

        <p
          style={{
            margin: '8px 0 0',
            textAlign: 'center',
            fontSize: 11,
            lineHeight: 1.4,
            color: '#b6a3c9',
          }}
        >
          Break down until the base case
        </p>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
          borderTop: '1px solid rgba(101, 69, 111, 0.5)',
          paddingTop: 10,
        }}
      >
        <span
          style={{
            fontSize: 11,
            letterSpacing: '0.05em',
            color: '#b6a3c9',
          }}
        >
          OPTIMAL MOVES
        </span>

        <strong
          style={{
            color: '#63e7c9',
            fontSize: 17,
            whiteSpace: 'nowrap',
          }}
        >
          2<sup>{diskCount}</sup> − 1 = {minimumMoves}
        </strong>
      </div>
    </section>
  );
}
