export default function Home() {
  return (
    <main style={{ maxWidth: 720, margin: "0 auto" }}>
      <p style={{ color: "#93c5fd", fontWeight: 700 }}>RENAISSANCE · QA INFRASTRUCTURE</p>
      <h1>CircleCI QA Bridge</h1>
      <p>This isolated service exposes read-only CircleCI pipeline and test information over MCP.</p>
      <p>Health: application online. MCP endpoint: <code>/api/mcp</code>.</p>
      <p>Authentication and CircleCI credentials are required before QA data can be read.</p>
    </main>
  );
}
