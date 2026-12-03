import { createEvalPlugin } from "@/utils";

export default createEvalPlugin({
  name: "eval-async",
  trigger: "!!",
  wrap: (code) => `(async () => {\n${code}\n})()`,
});
