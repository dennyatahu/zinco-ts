export interface SplitResult {
  readonly head: string | undefined;
  readonly tail: string | undefined;
}

export const splitFirstWord = (input: string | undefined): SplitResult => {
  if (!input) return { head: undefined, tail: undefined };

  const boundary = input.search(/\s/);
  if (boundary === -1) return { head: input, tail: undefined };

  return { head: input.slice(0, boundary), tail: input.slice(boundary).trimStart() };
};
