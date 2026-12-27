// Turns literal <br> tags into line breaks. All other HTML stays inert.
type Node = { type: string; value?: string; children?: Node[] };
export default function remarkBr() {
  const walk = (node: Node) => {
    if (node.type === "html" && /^<br\s*\/?>$/i.test(node.value ?? "")) { node.type = "break"; delete node.value; }
    node.children?.forEach(walk);
  };
  return walk;
}
