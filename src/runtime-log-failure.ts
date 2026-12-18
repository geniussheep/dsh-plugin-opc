export function detectRuntimeLogFailure(runtimeLog?: string): string | undefined {
  let tail = (runtimeLog ?? '').slice(-4000)
  if (!tail.trim()) return undefined
  const startupMatches = [...tail.matchAll(/(?:^|\n)[^\n]*(?:Standard Commons Logging discovery|:: Spring Boot ::|Starting [A-Z]\w*Application|Uvicorn running on|Listening on http)/gi)]
  if (startupMatches.length > 0) {
    tail = tail.slice(startupMatches.at(-1)!.index)
  }
  const springCrash = /APPLICATION FAILED TO START|Error starting ApplicationContext|BeanCreationException|UnsatisfiedDependencyException|SpringApplication\.lambda\$callRunners/i.test(tail)
  const gracefulCrash = /o\.s\.b\.w\.e\.tomcat\.GracefulShutdown|Commencing graceful shutdown/i.test(tail) &&
    /Exception|Error|Shutdown completed/i.test(tail)
  const genericCrash = /Traceback \(most recent call last\):|ModuleNotFoundError:|ImportError:|SyntaxError:|Cannot find module|UnhandledPromiseRejection|EADDRINUSE|panic:|FATAL:/i.test(tail)
  if (springCrash || gracefulCrash || genericCrash) {
    return '容器运行日志检测到启动或运行异常，建议点击「让 AI 分析修复问题」排查根因。'
  }
  return undefined
}
