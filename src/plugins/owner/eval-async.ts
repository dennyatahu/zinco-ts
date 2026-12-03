import { createEvalPlugin } from "@/modules/eval";

export default createEvalPlugin({
  name: "eval-async",
  trigger: "!!",
  wrapCode: (code) => `(async () => {\n${code}\n})()`,
});
