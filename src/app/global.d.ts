// Extends the global JSX intrinsic elements so the semantic contentinfo
// and search landmark elements are accepted by the TypeScript compiler.
declare global {
  namespace JSX {
    interface IntrinsicElements {
      contentinfo: Record<string, unknown>;
      search: Record<string, unknown>;
    }
  }
}

export {};
