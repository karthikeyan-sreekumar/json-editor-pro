import { useJsonStore, applyFilters } from '../store/jsonStore';
import { TreeNode } from './TreeNode';

export function TreeView() {
  const { parsedJson, filterSelections, updateValue } = useJsonStore();

  if (parsedJson === null) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>Paste JSON in the Text tab to view the tree</p>
      </div>
    );
  }

  const filteredData = applyFilters(parsedJson, filterSelections);

  return (
    <div className="h-full overflow-auto p-4 font-mono text-sm">
      <TreeNode
        keyName={null}
        value={filteredData}
        depth={0}
        defaultExpanded
        onValueChange={updateValue}
      />
    </div>
  );
}
