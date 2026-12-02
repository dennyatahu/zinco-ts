export const splitString = (
  input: string | undefined,
): { first: string | undefined; rest: string | undefined } => {
  if (typeof input !== "string" || !input) {
    return { first: undefined, rest: undefined };
  }

  const index = input.search(/\s/);

  return {
    first: index === -1 ? input : input.slice(0, index),
    rest: index === -1 ? undefined : input.slice(index).trimStart(),
  };
};
