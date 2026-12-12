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
        <strong>Available Nodes</strong>
        <small>{nodeCount} total</small>
      </div>
      <div className="power-grid-node-controls" role="group" aria-label="Node selection controls">
        {levels.map((level, depth) => (
          <div key={depth} className="power-grid-node-level">
            <span className="power-grid-level-label">LEVEL {depth + 1}</span>
            <div className="power-grid-node-row">
              {level.map((node) => {
                const active = activated.includes(node.id);
                const isHighlighted = node.id === highlightedNode;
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
                        ? `Node ${node.id}, powered`
                        : isHighlighted
                          ? `Activate node ${node.id}, suggested next node`
                          : `Activate node ${node.id}`
                    }
                    title={
                      active
                        ? `Node ${node.id} powered`
                        : isHighlighted
                          ? `Activate node ${node.id} (suggested next)`
                          : `Activate node ${node.id}`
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
        <span><i className="power-grid-legend-dot powered" />Powered</span>
        <span><i className="power-grid-legend-dot inactive" />Unpowered</span>
      </div>
    </div>
  );
}
