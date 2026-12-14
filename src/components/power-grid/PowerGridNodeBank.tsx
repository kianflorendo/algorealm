import type { TreeNode } from '../../games/binary-tree/tree.ts';

type Props = {
  levels: TreeNode[][];
  activated: string[];
  highlightedNode: string | null;
  complete: boolean;
  nodeCount: number;
  onSelect: (id: string) => void;
};

export default function PowerGridNodeBank({
  levels,
  activated,
  highlightedNode,
  complete,
  nodeCount,
  onSelect,
}: Props) {
  return (
    <div className="power-grid-node-bank">
      <div className="power-grid-node-bank-heading">
        <strong>Feeder Stations</strong>
        <small>{nodeCount} stations</small>
      </div>
      <div className="power-grid-node-controls" role="group" aria-label="Feeder station inspection controls">
        {levels.map((level, depth) => (
          <div key={depth} className="power-grid-node-level">
            <span className="power-grid-level-label">FEEDER LEVEL {depth + 1}</span>
            <div className="power-grid-node-row">
              {level.map((node) => {
                const active = activated.includes(node.id);
                const isHighlighted = node.id === highlightedNode;
                const role = depth === 0
                  ? 'distribution substation'
                  : node.left || node.right
                    ? 'feeder junction'
                    : 'transformer and load';
                return (
                  <button
                    key={node.id}
                    type="button"
                    className={[
                      'power-grid-node-button',
                      active ? 'powered' : '',
                      isHighlighted ? 'highlighted' : '',
                    ].filter(Boolean).join(' ')}
                    onClick={() => onSelect(node.id)}
                    disabled={active || complete}
                    aria-label={
                      active
                        ? `Station ${node.id}, ${role}, inspected`
                        : isHighlighted
                          ? `Inspect station ${node.id}, ${role}, suggested next station`
                          : `Inspect station ${node.id}, ${role}`
                    }
                    title={
                      active
                        ? `Station ${node.id}, ${role}, inspected`
                        : isHighlighted
                          ? `Inspect station ${node.id} (${role}, suggested next)`
                          : `Inspect station ${node.id} (${role})`
                    }
                  >
                    {node.id}
                    {isHighlighted && (
                      <span className="power-grid-highlight-badge" aria-hidden="true">★</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="power-grid-node-legend">
        <span><i className="power-grid-legend-dot powered" />Inspected</span>
        <span><i className="power-grid-legend-dot inactive" />Awaiting inspection</span>
      </div>
    </div>
  );
}
