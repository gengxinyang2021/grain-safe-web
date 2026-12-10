import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { DEMO_SCRIPTS } from '@/mocks'
import { useAlarmStore, useAuthStore } from '@/stores'

export function useDemoScript() {
  const router = useRouter()
  const alarmStore = useAlarmStore()
  const authStore = useAuthStore()

  function runScript(eventNo: number) {
    const result = alarmStore.triggerDemoScript(eventNo)
    if (!result) return
    if (authStore.currentDepotId !== 'all' && authStore.currentDepotId !== result.script.depotId) {
      if (authStore.accessibleDepots.some((d) => d.id === result.script.depotId)) {
        authStore.setCurrentDepot(result.script.depotId)
      }
    }
    ElMessage.warning({
      message: `已触发演示剧本 · ${result.script.title}`,
      duration: 3200
    })
  }

  function jumpToScriptTarget(eventNo: number) {
    const script = DEMO_SCRIPTS.find((s) => s.eventNo === eventNo)
    if (!script) return
    alarmStore.dismissPopup()
    router.push({
      path: script.targetRoute,
      query: {
        ...(script.alarmId ? { alarmId: script.alarmId } : {}),
        ...(script.permitId ? { permitId: script.permitId } : {}),
        demoEvent: String(script.eventNo)
      }
    })
  }

  return {
    scripts: DEMO_SCRIPTS,
    runScript,
    jumpToScriptTarget
  }
}
