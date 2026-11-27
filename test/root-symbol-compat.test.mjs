/**
 * Cross-module state sharing behind a Cordis 4.2 root.
 *
 * `test/context-root.test.mjs` owns the unit contract of `rootOf()` and the static
 * "no direct ctx.root read" scan. This suite covers what those units alone cannot: two
 * sibling contexts that share a symbol root must reach one state row in each registry
 * that keys by root — preset modes and discovery observations.
 */
import { joinMode, enabledModes } from '../lib/presets/registry.js'
import { observeSelection, pendingSelection } from '../lib/discovery/observations.js'
import { assert, test, report } from './lib/harness.mjs'

const ROOT = Symbol.for('cordis.root')

/**
 * A stand-in for the 4.2 context proxy: symbol reads pass through to the target, while
 * the string `root` read is refused exactly as cordis refuses it inside a plugin fiber.
 */
function symbolRootContext(root) {
  const target = { [ROOT]: root, emit() {} }
  return new Proxy(target, {
    get(object, property, receiver) {
      if (property === 'root') throw new Error('cannot get property "root" without inject')
      return Reflect.get(object, property, receiver)
    },
  })
}

await test('symbol-root children share preset mode state', () => {
  const shared = {}
  const writer = symbolRootContext(shared), reader = symbolRootContext(shared)
  const config = { batchingGuidance: true }
  const leave = joinMode(writer, 'shell', config)
  assert.equal(enabledModes(reader).get('shell'), config)
  leave()
  assert.equal(enabledModes(reader).size, 0)
})

await test('symbol-root children share discovery observations', () => {
  const shared = {}
  const writer = symbolRootContext(shared), reader = symbolRootContext(shared)
  const agent = { id: 'agents/main' }, pending = new Set(['ops_read'])
  const stop = observeSelection(writer, agent, pending)
  assert.equal(pendingSelection(reader, agent), pending)
  stop()
  assert.equal(pendingSelection(reader, agent), undefined)
})

report('root-symbol-compat')
