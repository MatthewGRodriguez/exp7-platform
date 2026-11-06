var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// js_out/browser/jrender_runtime_wasip3.js
function instantiate(getCoreModule, imports, instantiateCore, options) {
  const WebAssembly2 = options?.shim?.globals?.WebAssembly ?? globalThis.WebAssembly;
  if (typeof instantiateCore === "undefined") {
    if (typeof WebAssembly2 === "undefined") throw new Error("no WebAssembly implementation is available: pass instantiateCore or options.shim.globals.WebAssembly");
    instantiateCore = (module, importObject) => WebAssembly2.instantiate(module, importObject);
  }
  let dv = new DataView(new ArrayBuffer());
  const dataView = (mem) => dv.buffer === mem.buffer ? dv : dv = new DataView(mem.buffer);
  function _maybeSyncGenerator(genFn) {
    return function(...args) {
      const gen2 = genFn.apply(this, args);
      const step = (method, value) => {
        while (true) {
          const { value: yielded, done } = gen2[method](value);
          if (done) {
            return yielded;
          }
          if (yielded === null || typeof yielded !== "object" && typeof yielded !== "function" || typeof yielded.then !== "function") {
            method = "next";
            value = yielded;
            continue;
          }
          return Promise.resolve(yielded).then(
            (res) => step("next", res),
            (err) => step("throw", err)
          );
        }
      };
      return step("next", void 0);
    };
  }
  function toInt64(val) {
    const converted = BigInt(val);
    return BigInt.asIntN(64, converted);
  }
  function toUint64(val) {
    const converted = BigInt(val);
    return BigInt.asUintN(64, converted);
  }
  function toUint32(val) {
    return val >>> 0;
  }
  function _isValidNumericPrimitive(ty, v) {
    if (v === void 0 || v === null) {
      return false;
    }
    switch (ty) {
      case "bool":
        return v === 0 || v === 1;
        break;
      case "u8":
        return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 255;
        break;
      case "s8":
        return typeof v === "number" && Number.isInteger(v) && v >= -128 && v <= 127;
        break;
      case "u16":
        return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 65535;
        break;
      case "s16":
        return typeof v === "number" && Number.isInteger(v) && v >= -32768 && v <= 32767;
      case "u32":
        return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 4294967295;
      case "s32":
        return typeof v === "number" && Number.isInteger(v) && v >= -2147483648 && v <= 2147483647;
      case "u64":
        return typeof v === "bigint" && v >= 0 && v <= 18446744073709551615n;
      case "s64":
        return typeof v === "bigint" && v >= -9223372036854775808n && v <= 9223372036854775807n;
        break;
      case "f32":
      case "f64":
        return typeof v === "number";
      default:
        return false;
    }
    return true;
  }
  function _requireValidNumericPrimitive(ty, v) {
    if (v === void 0 || v === null || !_isValidNumericPrimitive(ty, v)) {
      throw new TypeError(`invalid ${ty} value [${v}]`);
    }
    return true;
  }
  const isLE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  function _utf16AllocateAndEncode(str, realloc, memory) {
    if (typeof str !== "string") {
      throw new TypeError("expected a string, received [" + typeof str + "]");
    }
    const len = str.length;
    const ptr = realloc(0, 0, 2, len * 2);
    const out = new Uint16Array(memory.buffer, ptr, len);
    const put = isLE ? (i, ch) => {
      out[i] = ch;
    } : (i, ch) => {
      out[i] = (ch & 255) << 8 | ch >>> 8;
    };
    for (let i = 0; i < len; i++) {
      let ch = str.charCodeAt(i);
      if ((ch & 63488) === 55296) {
        if (ch < 56320 && i + 1 < len && (str.charCodeAt(i + 1) & 64512) === 56320) {
          put(i++, ch);
          ch = str.charCodeAt(i);
        } else {
          ch = 65533;
        }
      }
      put(i, ch);
    }
    return { ptr, len, codepoints: [...str].length };
  }
  function _compactUtf16AllocateAndEncode(str, realloc, memory) {
    if (typeof str !== "string") {
      throw new TypeError("expected a string");
    }
    if (str.length >= 2147483648) {
      throw new RangeError("compact UTF-16 string is too long");
    }
    for (let i = 0; i < str.length; i++) {
      if (str.charCodeAt(i) > 255) {
        const encoded = _utf16AllocateAndEncode(str, realloc, memory);
        return { ...encoded, len: (encoded.len | 2147483648) >>> 0 };
      }
    }
    const ptr = realloc(0, 0, 2, str.length) >>> 0;
    if (ptr % 2 !== 0) {
      throw new RangeError("unaligned compact UTF-16 allocation");
    }
    const bytes = new Uint8Array(memory.buffer, ptr, str.length);
    for (let i = 0; i < str.length; i++) {
      bytes[i] = str.charCodeAt(i);
    }
    return { ptr, len: str.length };
  }
  const TEXT_ENCODER_UTF8 = new TextEncoder();
  function _utf8AllocateAndEncode(s, realloc, memory) {
    if (typeof s !== "string") {
      throw new TypeError("expected a string, received [" + typeof s + "]");
    }
    if (s.length === 0) {
      return { ptr: 1, len: 0 };
    }
    let len = 0;
    let codepoints = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      codepoints++;
      if (ch < 128) {
        len += 1;
      } else if (ch < 2048) {
        len += 2;
      } else if (ch >= 55296 && ch <= 56319 && i + 1 < s.length && (s.charCodeAt(i + 1) & 64512) === 56320) {
        len += 4;
        i++;
      } else {
        len += 3;
      }
    }
    const ptr = realloc(0, 0, 1, len);
    const { read, written } = TEXT_ENCODER_UTF8.encodeInto(
      s,
      new Uint8Array(memory.buffer, ptr, len)
    );
    if (read !== s.length || written !== len) {
      throw new Error("failed to encode whole string");
    }
    const res = { ptr, len, codepoints };
    return res;
  }
  const T_FLAG = 1 << 30;
  const T_OWN = 2 ** 32;
  const HANDLE_INDEX_SPACES = /* @__PURE__ */ new Map();
  function getHandleIndexSpace(key) {
    let space = HANDLE_INDEX_SPACES.get(key);
    if (space === void 0) {
      space = {
        next: 1,
        free: [],
        alloc() {
          return this.free.length > 0 ? this.free.pop() : this.next++;
        },
        release(idx) {
          this.free.push(idx);
        }
      };
      HANDLE_INDEX_SPACES.set(key, space);
    }
    return space;
  }
  function rscTableCreateOwn(table, rep2) {
    rep2 >>>= 0;
    table._createdReps.add(rep2);
    const handle = getHandleIndexSpace(table._componentIdx ?? table).alloc();
    table[handle << 1] = 0;
    table[(handle << 1) + 1] = rep2 + T_OWN;
    return handle;
  }
  const RESOURCE_SCOPE_TASKS = /* @__PURE__ */ new Map();
  const WebAssemblyRuntimeError = WebAssembly2.RuntimeError;
  function rscTableRemove(table, handle) {
    const scope = table[handle << 1];
    const val = table[(handle << 1) + 1];
    const own = val >= T_OWN;
    const rep2 = own ? val - T_OWN : val;
    if (val === void 0 || (scope & T_FLAG) !== 0) {
      throw new WebAssemblyRuntimeError(`unknown handle index ${handle}`);
    }
    if (own && scope !== 0) {
      throw new WebAssemblyRuntimeError("cannot remove owned resource while borrowed");
    }
    const borrowTask = own ? void 0 : RESOURCE_SCOPE_TASKS.get(scope);
    table[handle << 1] = T_FLAG;
    table[(handle << 1) + 1] = 0;
    getHandleIndexSpace(table._componentIdx ?? table).release(handle);
    borrowTask?.removeBorrowedHandle();
    return { rep: rep2, scope, own };
  }
  let RESOURCE_SCOPE_ID = 0;
  const ASYNC_STATE = /* @__PURE__ */ new Map();
  function promiseWithResolvers() {
    if (Promise.withResolvers) {
      return Promise.withResolvers();
    } else {
      let resolve2;
      let reject2;
      const promise2 = new Promise((res, rej) => {
        resolve2 = res;
        reject2 = rej;
      });
      return { promise: promise2, resolve: resolve2, reject: reject2 };
    }
  }
  const _debugLog = (...args) => {
    if (!globalThis?.process?.env?.JCO_DEBUG) {
      return;
    }
    console.debug(...args);
  };
  class Waitable {
    #componentIdx;
    #pendingEventFn = null;
    #promise;
    #resolve;
    #reject;
    #waitableSet = null;
    #hasSyncWaiter = false;
    #idx = null;
    // to component-global waitables
    target;
    constructor(args) {
      const { componentIdx: componentIdx2, target } = args;
      this.#componentIdx = componentIdx2;
      this.target = args.target;
      this.#resetPromise();
    }
    componentIdx() {
      return this.#componentIdx;
    }
    isInSet() {
      return this.#waitableSet !== null;
    }
    idx() {
      return this.#idx;
    }
    setIdx(idx) {
      if (idx === 0) {
        throw new Error("waitable idx cannot be zero");
      }
      this.#idx = idx;
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    #resetPromise() {
      const { promise: promise2, resolve: resolve2, reject: reject2 } = promiseWithResolvers();
      this.#promise = promise2;
      this.#resolve = resolve2;
      this.#reject = reject2;
    }
    resolve() {
      this.#resolve();
    }
    reject(err) {
      this.#reject(err);
    }
    promise() {
      return this.#promise;
    }
    hasPendingEvent() {
      return this.#pendingEventFn !== null;
    }
    setPendingEvent(fn) {
      _debugLog("[Waitable#setPendingEvent()] args", {
        waitable: this,
        inSet: this.#waitableSet
      });
      this.#pendingEventFn = fn;
    }
    getPendingEvent() {
      _debugLog("[Waitable#getPendingEvent()] args", {
        waitable: this,
        inSet: this.#waitableSet,
        hasPendingEvent: this.#pendingEventFn !== null
      });
      if (this.#pendingEventFn === null) {
        return null;
      }
      const eventFn = this.#pendingEventFn;
      this.#pendingEventFn = null;
      const e = eventFn();
      this.#resetPromise();
      return e;
    }
    join(waitableSet) {
      _debugLog("[Waitable#join()] args", {
        waitable: this,
        waitableSet,
        isRemoval: waitableSet === null
      });
      if (this.#waitableSet === void 0) {
        throw new TypeError("waitable set must be not be undefined");
      }
      if (this.#waitableSet) {
        this.#waitableSet.removeWaitable(this);
      }
      this.#waitableSet = waitableSet;
      if (waitableSet) {
        this.#waitableSet.addWaitable(this);
      }
    }
    drop() {
      _debugLog("[Waitable#drop()] args", {
        componentIdx: this.#componentIdx,
        waitable: this
      });
      this.join(null);
    }
    async waitForPendingEvent(args) {
      const { cstate } = args;
      if (!cstate) {
        throw new TypeError("missing component state");
      }
      if (this.#waitableSet !== null || this.#hasSyncWaiter) {
        throw new Error("waitable is already in a set/has a sync waiter");
      }
      this.#hasSyncWaiter = true;
      await cstate.waitUntil({
        cancellable: false,
        readyFn: () => this.hasPendingEvent()
      });
      this.#hasSyncWaiter = false;
    }
  }
  const INSTANCE_FLAGS = /* @__PURE__ */ new Map();
  const STORE_TRAP = { error: null };
  const STORE_ASYNC_STATE = { deadlockCheck: null, pendingHostOperations: 0 };
  function _checkForDeadlock() {
    if (STORE_ASYNC_STATE.deadlockCheck !== null || STORE_TRAP.error !== null) {
      return;
    }
    STORE_ASYNC_STATE.deadlockCheck = setTimeout(() => {
      STORE_ASYNC_STATE.deadlockCheck = null;
      if (STORE_TRAP.error !== null || STORE_ASYNC_STATE.pendingHostOperations > 0) {
        return;
      }
      const suspendedTasks = /* @__PURE__ */ new Set();
      for (const state of ASYNC_STATE.values()) {
        if (state.hasPendingSchedulerWork()) {
          state.runTickLoop();
          return;
        }
        for (const meta of state.suspendedTaskMetas()) {
          suspendedTasks.add(meta.task);
        }
      }
      const unresolvedRoots = /* @__PURE__ */ new Set();
      for (const task of suspendedTasks) {
        const root = task.getRootTask();
        if (!root.isResolvedState()) {
          unresolvedRoots.add(root);
        }
      }
      if (unresolvedRoots.size === 0) {
        return;
      }
      const err = new WebAssemblyRuntimeError("wasm trap: deadlock detected: event loop cannot make further progress");
      err.deadlockDetail = {
        pendingHostOperations: STORE_ASYNC_STATE.pendingHostOperations,
        suspendedTasks: [...suspendedTasks].map((task) => ({
          taskID: task.id(),
          componentIdx: task.componentIdx(),
          state: task.taskState(),
          rootTaskID: task.getRootTask().id()
        })),
        unresolvedRootTaskIDs: [...unresolvedRoots].map((root) => root.id())
      };
      STORE_TRAP.error = err;
      for (const root of unresolvedRoots) {
        root.setErrored(err);
        root.reject(err);
      }
      for (const task of suspendedTasks) {
        if (!task.isResolvedState() && unresolvedRoots.has(task.getRootTask())) {
          task.setErrored(err);
          task.reject(err);
        }
      }
      for (const state of ASYNC_STATE.values()) {
        state.markTrapped(err);
      }
      for (const state of ASYNC_STATE.values()) {
        state.abandonLockWaiters();
      }
      for (const state of ASYNC_STATE.values()) {
        state.abandonAdmissionWaiters();
      }
      for (const state of ASYNC_STATE.values()) {
        state.runTickLoop();
      }
    }, 0);
  }
  const CORE_TRAP_MESSAGES = /* @__PURE__ */ new Map([
    ["unreachable", "wasm trap: wasm `unreachable` instruction executed"],
    ["memory access out of bounds", "wasm trap: out of bounds memory access"],
    ["divide by zero", "wasm trap: integer divide by zero"],
    ["remainder by zero", "wasm trap: integer divide by zero"],
    ["divide result unrepresentable", "wasm trap: integer overflow"],
    ["float unrepresentable in integer range", "wasm trap: invalid conversion to integer"],
    ["table index is out of bounds", "wasm trap: undefined element: out of bounds table access"],
    ["function signature mismatch", "wasm trap: indirect call type mismatch"],
    ["call stack exhausted", "wasm trap: call stack exhausted"]
  ]);
  function _normalizeCoreTrap(err) {
    if (!(err instanceof WebAssemblyRuntimeError)) {
      return err;
    }
    const message = CORE_TRAP_MESSAGES.get(err.message);
    if (message !== void 0) {
      err.message = message;
    }
    return err;
  }
  class RepTable {
    // Sentinel marking a freed slot; the freelist link for a freed slot
    // lives in the odd cell. This keeps get()/contains()/remove() on freed
    // reps well-defined (previously they returned/corrupted freelist links).
    static FREE = /* @__PURE__ */ Symbol("RepTable.free");
    #data = [0, null];
    #size = 0;
    #target;
    // An index space shared with the other handle kinds of a component
    // instance (see `getHandleIndexSpace`); without one, this table keeps
    // its own free list.
    #space = null;
    constructor(args) {
      this.target = args?.target;
      this.#space = args?.space ?? null;
    }
    data() {
      return this.#data;
    }
    insert(val) {
      if (this.#space !== null) {
        const rep2 = this.#space.alloc();
        this.#data[rep2 << 1] = val;
        this.#data[(rep2 << 1) + 1] = null;
        this.#size += 1;
        return rep2;
      }
      _debugLog("[RepTable#insert()] args", { val, target: this.target });
      const freeIdx = this.#data[0];
      if (freeIdx === 0) {
        this.#data.push(val);
        this.#data.push(null);
        const rep2 = (this.#data.length >> 1) - 1;
        _debugLog("[RepTable#insert()] inserted", { val, target: this.target, rep: rep2 });
        this.#size += 1;
        return rep2;
      }
      const placementIdx = freeIdx << 1;
      if (this.#data[placementIdx] !== RepTable.FREE) {
        throw new Error("corrupt rep table freelist: head does not point at a freed slot");
      }
      this.#data[0] = this.#data[placementIdx + 1];
      this.#data[placementIdx] = val;
      this.#data[placementIdx + 1] = null;
      _debugLog("[RepTable#insert()] inserted", { val, target: this.target, rep: freeIdx });
      this.#size += 1;
      return freeIdx;
    }
    get(rep2) {
      _debugLog("[RepTable#get()] args", { rep: rep2, target: this.target });
      if (rep2 === 0) {
        throw new WebAssemblyRuntimeError("invalid resource rep during get, (cannot be 0)");
      }
      const baseIdx = rep2 << 1;
      const val = this.#data[baseIdx];
      if (val === RepTable.FREE) {
        return void 0;
      }
      return val;
    }
    contains(rep2) {
      _debugLog("[RepTable#contains()] args", { rep: rep2, target: this.target });
      if (rep2 === 0) {
        throw new Error("invalid resource rep during contains, (cannot be 0)");
      }
      const baseIdx = rep2 << 1;
      const val = this.#data[baseIdx];
      return val !== RepTable.FREE && !!val;
    }
    remove(rep2) {
      _debugLog("[RepTable#remove()] args", { rep: rep2, target: this.target });
      if (rep2 === 0) {
        throw new Error("invalid resource rep during remove, (cannot be 0)");
      }
      if (this.#space !== null) {
        const baseIdx2 = rep2 << 1;
        const val2 = this.#data[baseIdx2];
        if (val2 === void 0 || val2 === RepTable.FREE) {
          throw new WebAssemblyRuntimeError(`unknown handle index ${rep2}`);
        }
        this.#data[baseIdx2] = RepTable.FREE;
        this.#data[baseIdx2 + 1] = null;
        this.#size -= 1;
        this.#space.release(rep2);
        return val2;
      }
      if (this.#data.length === 2) {
        throw new Error("invalid");
      }
      const baseIdx = rep2 << 1;
      if (baseIdx >= this.#data.length) {
        throw new Error(`invalid rep [${rep2}] during remove, out of range`);
      }
      const val = this.#data[baseIdx];
      if (val === RepTable.FREE) {
        throw new WebAssemblyRuntimeError(`double removal of rep [${rep2}] (already freed)`);
      }
      this.#data[baseIdx] = RepTable.FREE;
      this.#data[baseIdx + 1] = this.#data[0];
      this.#data[0] = rep2;
      this.#size -= 1;
      return val;
    }
    size() {
      return this.#size;
    }
    clear() {
      _debugLog("[RepTable#clear()] args", { rep, target: this.target });
      this.#data = [0, null];
    }
  }
  class ComponentAsyncState {
    static EVENT_HANDLER_EVENTS = ["backpressure-change"];
    static TickResult = {
      // no suspended tasks remain
      DONE: "done",
      // a suspended task was resumed (more may be ready)
      RESUMED: "resumed",
      // suspended tasks remain but none were ready
      IDLE: "idle"
    };
    #componentIdx;
    #callingAsyncImport = false;
    #syncImportWait = promiseWithResolvers();
    #lockHolderTaskID = null;
    #lockWaiters = [];
    #admissionQueue = [];
    #lockHandoffScheduled = false;
    #pendingTaskStarts = 0;
    #parkedTasks = /* @__PURE__ */ new Map();
    // Suspended threads, oldest first (a Map iterates in insertion
    // order, so no separate queue is kept for them).
    #suspendedThreadsByRef = /* @__PURE__ */ new Map();
    #errored = null;
    #trapped = false;
    #trapError = null;
    #backpressure = 0;
    #backpressureWaiters = 0n;
    #handlerMap = /* @__PURE__ */ new Map();
    #nextHandlerID = 0n;
    #tickLoop = null;
    #tickLoopInterval = null;
    #onExclusiveReleaseHandlers = [];
    #mayLeave = true;
    handles;
    subtasks;
    threads;
    constructor(args) {
      this.#componentIdx = args.componentIdx;
      this.handles = new RepTable({
        target: `component [${this.#componentIdx}] handles (waitable objects)`,
        space: getHandleIndexSpace(this.#componentIdx)
      });
      this.subtasks = new RepTable({ target: `component [${this.#componentIdx}] subtasks` });
      this.threads = new RepTable({ target: `component [${this.#componentIdx}] threads` });
    }
    componentIdx() {
      return this.#componentIdx;
    }
    get mayLeave() {
      const flags = INSTANCE_FLAGS.get(this.#componentIdx);
      return flags === void 0 ? this.#mayLeave : flags.value === 1;
    }
    set mayLeave(value) {
      if (typeof value !== "boolean") {
        throw new TypeError("mayLeave must be a boolean");
      }
      this.#mayLeave = value;
      const flags = INSTANCE_FLAGS.get(this.#componentIdx);
      if (flags !== void 0) {
        flags.value = value ? 1 : 0;
      }
    }
    errored() {
      return this.#errored !== null;
    }
    setErrored(err) {
      _debugLog("[ComponentAsyncState#setErrored()] component errored", { err, componentIdx: this.#componentIdx });
      if (this.#errored) {
        return;
      }
      if (!err) {
        err = new Error("error elswehere (see other component instance error)");
        err.componentIdx = this.#componentIdx;
      }
      this.#errored = err;
    }
    markTrapped(err) {
      if (!(err instanceof WebAssemblyRuntimeError)) {
        return false;
      }
      err = _normalizeCoreTrap(err);
      this.#trapped = true;
      if (this.#trapError === null) {
        this.#trapError = err;
      }
      _debugLog("[ComponentAsyncState#markTrapped()] component trapped", { err, componentIdx: this.#componentIdx });
      if (STORE_TRAP.error === null) {
        STORE_TRAP.error = err;
      }
      return true;
    }
    isTrapped() {
      return this.#trapped;
    }
    // For work that was already under way or queued when the instance
    // trapped: it fails with that trap (nothing runs after a trap).
    throwIfInterrupted() {
      if (this.#trapped) {
        throw this.#trapError ?? new WebAssemblyRuntimeError("wasm trap: cannot enter component instance");
      }
    }
    throwIfTrapped() {
      if (this.#trapped) {
        throw new WebAssemblyRuntimeError("wasm trap: cannot enter component instance");
      }
    }
    callingSyncImport(val) {
      if (val === void 0) {
        return this.#callingAsyncImport;
      }
      if (typeof val !== "boolean") {
        throw new TypeError("invalid setting for async import");
      }
      const prev = this.#callingAsyncImport;
      this.#callingAsyncImport = val;
      if (prev === true && this.#callingAsyncImport === false) {
        this.#notifySyncImportEnd();
      }
    }
    #notifySyncImportEnd() {
      const existing = this.#syncImportWait;
      this.#syncImportWait = promiseWithResolvers();
      existing.resolve();
    }
    async waitForSyncImportCallEnd() {
      await this.#syncImportWait.promise;
    }
    setBackpressure(v) {
      this.#backpressure = v;
      return this.#backpressure;
    }
    getBackpressure() {
      return this.#backpressure;
    }
    incrementBackpressure() {
      const current = this.#backpressure;
      if (current < 0 || current > 2 ** 16) {
        throw new Error(`invalid current backpressure value [${current}]`);
      }
      const newValue = this.getBackpressure() + 1;
      if (newValue >= 2 ** 16) {
        throw new Error(`invalid new backpressure value [${newValue}], overflow`);
      }
      return this.setBackpressure(newValue);
    }
    decrementBackpressure() {
      const current = this.#backpressure;
      if (current < 0 || current > 2 ** 16) {
        throw new Error(`invalid current backpressure value [${current}]`);
      }
      const newValue = current - 1;
      if (newValue < 0) {
        throw new WebAssemblyRuntimeError("backpressure counter underflow");
      }
      return this.setBackpressure(newValue);
    }
    hasBackpressure() {
      return this.#backpressure > 0;
    }
    waitForBackpressure() {
      let backpressureCleared = false;
      const cstate = this;
      cstate.addBackpressureWaiter();
      const handlerID = this.registerHandler({
        event: "backpressure-change",
        fn: (bp) => {
          if (bp === 0) {
            cstate.removeHandler(handlerID);
            backpressureCleared = true;
          }
        }
      });
      return new Promise((resolve2) => {
        const interval = setInterval(() => {
          if (backpressureCleared) {
            return;
          }
          clearInterval(interval);
          cstate.removeBackpressureWaiter();
          resolve2(null);
        }, 0);
      });
    }
    registerHandler(args) {
      const { event, fn } = args;
      if (!event) {
        throw new Error("missing handler event");
      }
      if (!fn) {
        throw new Error("missing handler fn");
      }
      if (!ComponentAsyncState.EVENT_HANDLER_EVENTS.includes(event)) {
        throw new Error(`unrecognized event handler [${event}]`);
      }
      const handlerID = this.#nextHandlerID++;
      let handlers = this.#handlerMap.get(event);
      if (!handlers) {
        handlers = [];
        this.#handlerMap.set(event, handlers);
      }
      handlers.push({ id: handlerID, fn, event });
      return handlerID;
    }
    removeHandler(args) {
      const { event, handlerID } = args;
      const registeredHandlers = this.#handlerMap.get(event);
      if (!registeredHandlers) {
        return;
      }
      const found = registeredHandlers.find((h) => h.id === handlerID);
      if (!found) {
        return;
      }
      this.#handlerMap.set(event, this.#handlerMap.get(event).filter((h) => h.id !== handlerID));
    }
    getBackpressureWaiters() {
      return this.#backpressureWaiters;
    }
    addBackpressureWaiter() {
      this.#backpressureWaiters++;
    }
    removeBackpressureWaiter() {
      this.#backpressureWaiters--;
      if (this.#backpressureWaiters < 0) {
        throw new Error("unexepctedly negative number of backpressure waiters");
      }
    }
    // The per-slice mutual-exclusion lock for guest execution in this
    // component instance. Guest slices (callback invocations and
    // sync-lifted bodies) must be atomic per component even across the
    // JSPI suspensions jco introduces for host imports: wit-bindgen's
    // executors publish per-task state in single linear-memory cells
    // (the wasip3-task pointer, context-local storage discipline) that
    // an interleaved slice of the same component corrupts
    //
    // The lock is *owned*: acquisition records the holder task and
    // release is a no-op for anyone else, so a task exiting can no
    // longer drop a hold it does not own (blind acquire/release-any
    // was the previous discipline). Contended acquisition queues
    // FIFO; release hands the lock to the next waiter directly.
    isExclusivelyLocked() {
      return this.#lockHolderTaskID !== null;
    }
    exclusivelyLockedBy(taskID) {
      return this.#lockHolderTaskID === taskID;
    }
    exclusiveLock(taskID) {
      _debugLog("[ComponentAsyncState#exclusiveLock()]", {
        holder: this.#lockHolderTaskID,
        requester: taskID,
        componentIdx: this.#componentIdx
      });
      if (taskID === void 0 || taskID === null) {
        throw new Error("exclusive lock requires the acquiring task id");
      }
      if (this.#lockHolderTaskID !== null) {
        throw new Error(`component [${this.#componentIdx}] exclusive lock held by task [${this.#lockHolderTaskID}], requested by [${taskID}]`);
      }
      this.#lockHolderTaskID = taskID;
    }
    // Awaitable acquisition: takes the lock immediately when free,
    // otherwise queues FIFO behind the current holder and earlier
    // waiters. The resolved promise implies ownership.
    acquireExclusiveLock(taskID) {
      if (taskID === void 0 || taskID === null) {
        throw new Error("exclusive lock requires the acquiring task id");
      }
      if (this.#lockHolderTaskID === null) {
        this.#lockHolderTaskID = taskID;
        _debugLog("[ComponentAsyncState#acquireExclusiveLock()] acquired", {
          holder: taskID,
          componentIdx: this.#componentIdx
        });
        return;
      }
      if (this.#lockHolderTaskID === taskID) {
        throw new Error(`task [${taskID}] already holds the lock for component [${this.#componentIdx}]`);
      }
      _debugLog("[ComponentAsyncState#acquireExclusiveLock()] waiting", {
        holder: this.#lockHolderTaskID,
        requester: taskID,
        componentIdx: this.#componentIdx,
        queued: this.#lockWaiters.length
      });
      return new Promise((resolve2) => {
        this.#lockWaiters.push({ taskID, resolve: resolve2 });
      });
    }
    // Release every queued entry without granting ownership, so that
    // calls waiting to enter a trapped store fail instead of hanging.
    // FIFO admission of tasks entering this instance (Canonical ABI
    // `inst.pending`): a task enters only after every task that asked to
    // enter before it has entered or given up, so calls enter in the order
    // they were made, whatever each waits for on the way.
    takeAdmissionTicket(taskID) {
      const ticket = { taskID, ...promiseWithResolvers() };
      this.#admissionQueue.push(ticket);
      return ticket;
    }
    hasPendingAdmissions() {
      return this.#admissionQueue.length > 0;
    }
    waitForAdmissionTurn(ticket) {
      if (this.#admissionQueue[0] === ticket) {
        return;
      }
      return ticket.promise;
    }
    releaseAdmissionTicket(ticket) {
      const idx = this.#admissionQueue.indexOf(ticket);
      if (idx === -1) {
        return;
      }
      this.#admissionQueue.splice(idx, 1);
      if (idx === 0 && this.#admissionQueue.length > 0) {
        this.#admissionQueue[0].resolve();
      }
    }
    // Release every queued entry (the instance trapped): each then fails
    // in `enter()` instead of waiting forever.
    abandonAdmissionWaiters() {
      const tickets = this.#admissionQueue.splice(0);
      for (const ticket of tickets) {
        ticket.resolve();
      }
    }
    abandonLockWaiters() {
      const waiters = this.#lockWaiters.splice(0);
      for (const waiter of waiters) {
        waiter.resolve();
      }
    }
    cancelExclusiveLockWaiter(taskID) {
      const idx = this.#lockWaiters.findIndex((waiter2) => waiter2.taskID === taskID);
      if (idx === -1) {
        return false;
      }
      const [waiter] = this.#lockWaiters.splice(idx, 1);
      waiter.resolve();
      return true;
    }
    exclusiveRelease(taskID) {
      _debugLog("[ComponentAsyncState#exclusiveRelease()] args", {
        holder: this.#lockHolderTaskID,
        releaser: taskID,
        componentIdx: this.#componentIdx
      });
      if (this.#lockHolderTaskID !== taskID) {
        _debugLog("[ComponentAsyncState#exclusiveRelease()] ignoring foreign release", {
          holder: this.#lockHolderTaskID,
          releaser: taskID,
          componentIdx: this.#componentIdx
        });
        return false;
      }
      this.#lockHolderTaskID = null;
      this.#onExclusiveReleaseHandlers = this.#onExclusiveReleaseHandlers.filter((v) => !!v);
      for (const [idx, f] of this.#onExclusiveReleaseHandlers.entries()) {
        try {
          this.#onExclusiveReleaseHandlers[idx] = null;
          f();
        } catch (err) {
          _debugLog("error while executing handler for next exclusive release", err);
          throw err;
        }
      }
      this.#scheduleLockHandoff();
      return true;
    }
    #scheduleLockHandoff() {
      if (this.#lockHandoffScheduled || this.#lockWaiters.length === 0) {
        return;
      }
      this.#lockHandoffScheduled = true;
      queueMicrotask(() => {
        this.#lockHandoffScheduled = false;
        if (this.#lockHolderTaskID !== null) {
          return;
        }
        const next = this.#lockWaiters.shift();
        if (!next) {
          return;
        }
        this.#lockHolderTaskID = next.taskID;
        next.resolve();
      });
    }
    onNextExclusiveRelease(fn) {
      _debugLog("[ComponentAsyncState#()onNextExclusiveRelease] registering");
      this.#onExclusiveReleaseHandlers.push(fn);
    }
    async waitForExclusiveRelease() {
      while (this.isExclusivelyLocked()) {
        await new Promise((resolve2) => this.onNextExclusiveRelease(resolve2));
      }
    }
    // Callback drivers refer to the implicit thread by task ID.
    // Stackful built-ins pass their current thread directly.
    #getSuspendedTaskMeta(taskID) {
      const metas = [...this.#suspendedThreadsByRef.values()].filter((meta) => meta.thread.taskID() === taskID);
      return metas.find((meta) => meta.cancellable && this.suspendedThreadReady(meta.thread)) ?? metas[0];
    }
    suspendTask(args) {
      const { task, ...opts } = args;
      task.endFirstSlice();
      return this.suspendThread({ thread: task.defaultThread(), ...opts });
    }
    resumeTaskByID(taskID) {
      const meta = this.#getSuspendedTaskMeta(taskID);
      return meta ? this.resumeThread(meta.thread) : false;
    }
    suspendedTaskReady(taskID) {
      const meta = this.#getSuspendedTaskMeta(taskID);
      return meta ? this.suspendedThreadReady(meta.thread) : false;
    }
    suspendedTaskCancellable(taskID) {
      return !!this.#getSuspendedTaskMeta(taskID)?.cancellable;
    }
    isTaskSuspended(taskID) {
      return !!this.#getSuspendedTaskMeta(taskID);
    }
    *suspendedTaskMetas() {
      for (const meta of this.#suspendedThreadsByRef.values()) {
        yield { ...meta, task: meta.thread.task() };
      }
    }
    #removeSuspendedThreadMeta(thread) {
      const meta = this.#suspendedThreadsByRef.get(thread);
      this.#suspendedThreadsByRef.delete(thread);
      return meta;
    }
    suspendThread(args) {
      const { thread, readyFn, cancellable, onResume, suspended = false } = args;
      _debugLog("[ComponentAsyncState#suspendThread()]", {
        threadID: thread.id(),
        taskID: thread.taskID(),
        componentIdx: this.#componentIdx
      });
      if (thread.componentIdx() !== this.#componentIdx) {
        throw new Error("assert: thread component idx should match async state");
      }
      if (this.#suspendedThreadsByRef.has(thread)) {
        throw new Error(`thread [${thread.id()}] already suspended`);
      }
      let promise2;
      let resume;
      if (onResume) {
        resume = () => onResume(!thread.isCancelled() && !thread.isRejected() && !this.isTrapped());
      } else {
        const resolvers = promiseWithResolvers();
        promise2 = resolvers.promise;
        resume = () => resolvers.resolve(!thread.isCancelled() && !thread.isRejected() && !this.isTrapped());
      }
      this.#suspendedThreadsByRef.set(thread, { thread, cancellable, readyFn, resume, suspended });
      thread.notifyProgress();
      this.runTickLoop();
      _checkForDeadlock();
      return promise2;
    }
    resumeThread(thread) {
      const meta = this.#removeSuspendedThreadMeta(thread);
      if (!meta) {
        return false;
      }
      meta.resume();
      return true;
    }
    markThreadReady(thread) {
      const meta = this.#suspendedThreadsByRef.get(thread);
      if (!meta || !meta.suspended) {
        return false;
      }
      meta.suspended = false;
      meta.readyFn = () => true;
      this.runTickLoop();
      return true;
    }
    isThreadSuspended(thread) {
      return this.#suspendedThreadsByRef.get(thread)?.suspended ?? false;
    }
    isThreadReady(thread) {
      const meta = this.#suspendedThreadsByRef.get(thread);
      return !!meta && !meta.suspended && (meta.thread.isRejected() || meta.readyFn());
    }
    suspendedThreadReady(thread) {
      const meta = this.#suspendedThreadsByRef.get(thread);
      if (!meta) {
        return false;
      }
      if (!meta.readyFn) {
        throw new Error(`suspended thread [${thread.id()}] is missing a readiness function`);
      }
      if (this.isTrapped() || meta.thread.isRejected()) {
        return true;
      }
      if (!meta.readyFn()) {
        return false;
      }
      const task = meta.thread.task();
      return !task.needsExclusiveLock() || !this.isExclusivelyLocked() || this.exclusivelyLockedBy(task.id());
    }
    addPendingTaskStart() {
      this.#pendingTaskStarts++;
    }
    removePendingTaskStart() {
      this.#pendingTaskStarts--;
    }
    hasPendingSchedulerWork() {
      if (this.#pendingTaskStarts > 0) {
        return true;
      }
      if (this.#lockHandoffScheduled) {
        return true;
      }
      for (const meta of this.#suspendedThreadsByRef.values()) {
        if (this.suspendedThreadReady(meta.thread)) {
          return true;
        }
      }
      return false;
    }
    async runTickLoop() {
      if (this.#tickLoop !== null) {
        return;
      }
      this.#tickLoop = 1;
      setTimeout(async () => {
        let result = this.tick();
        while (result !== ComponentAsyncState.TickResult.DONE) {
          if (result === ComponentAsyncState.TickResult.IDLE) {
            _checkForDeadlock();
          }
          const delay = result === ComponentAsyncState.TickResult.RESUMED ? 0 : 10;
          await new Promise((resolve2) => setTimeout(resolve2, delay));
          result = this.tick();
        }
        this.#tickLoop = null;
      }, 10);
    }
    tick() {
      for (const [thread, meta] of this.#suspendedThreadsByRef) {
        if (!meta || !meta.readyFn) {
          throw new Error(`missing/invalid thread meta despite thread [${thread.id()}] being present`);
        }
        if (this.isTrapped() || meta.thread.isRejected()) {
          _debugLog("[ComponentAsyncState#tick()] detected thread rejection, leaving early", { meta });
          this.resumeThread(thread);
          return ComponentAsyncState.TickResult.RESUMED;
        }
        if (!this.suspendedThreadReady(thread)) {
          continue;
        }
        _debugLog("[ComponentAsyncState#tick()] resuming thread via tick", {
          threadID: thread.id(),
          componentIdx: this.#componentIdx
        });
        this.resumeThread(thread);
        return ComponentAsyncState.TickResult.RESUMED;
      }
      const idle = this.#suspendedThreadsByRef.size > 0;
      return idle ? ComponentAsyncState.TickResult.IDLE : ComponentAsyncState.TickResult.DONE;
    }
    createWaitable(args) {
      return new Waitable({ target: args?.target });
    }
  }
  function getOrCreateAsyncState(componentIdx2, init) {
    if (!ASYNC_STATE.has(componentIdx2)) {
      const newState = new ComponentAsyncState({ componentIdx: componentIdx2 });
      ASYNC_STATE.set(componentIdx2, newState);
    }
    return ASYNC_STATE.get(componentIdx2);
  }
  function getCurrentThread(componentIdx2, threadID, taskID) {
    if (componentIdx2 === -1) {
      return void 0;
    }
    if (threadID === void 0 || threadID === null || threadID === 0) {
      return void 0;
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    const thread = cstate.threads.get(threadID);
    if (!thread) {
      return void 0;
    }
    if (taskID !== void 0 && thread.taskID() !== taskID) {
      return void 0;
    }
    return { id: threadID, componentIdx: componentIdx2, taskID: thread.taskID(), task: thread.task(), thread };
  }
  const I32_MAX = 2147483647;
  const I32_MIN = -2147483648;
  const _typeCheckValidI32 = (n) => typeof n === "number" && n >= I32_MIN && n <= I32_MAX;
  const CURRENT_TASK_META = {};
  function _getGlobalCurrentThreadMeta(componentIdx2) {
    const v = componentIdx2 === void 0 || componentIdx2 === null ? CURRENT_TASK_META.current : CURRENT_TASK_META[componentIdx2];
    if (v === void 0 || v === null) {
      return void 0;
    }
    return { ...v };
  }
  function contextSet(ctx, value) {
    const { slot } = ctx;
    if (slot === void 0) {
      throw new TypeError("missing slot");
    }
    if (!_typeCheckValidI32(value)) {
      throw new Error("invalid value for context set (not valid i32)");
    }
    let currentThreadMeta = _getGlobalCurrentThreadMeta(ctx.componentIdx);
    let threadMeta = currentThreadMeta ? getCurrentThread(currentThreadMeta.componentIdx, currentThreadMeta.threadID, currentThreadMeta.taskID) : void 0;
    if (!threadMeta) {
      currentThreadMeta = _getGlobalCurrentThreadMeta();
      threadMeta = currentThreadMeta ? getCurrentThread(currentThreadMeta.componentIdx, currentThreadMeta.threadID, currentThreadMeta.taskID) : void 0;
    }
    if (!threadMeta) {
      throw new Error(`missing/incomplete global current thread meta for component idx [${ctx.componentIdx}] during context set`);
    }
    const thread = threadMeta.thread;
    if (!thread) {
      throw new Error("invalid/missing current thread in metadata while setting context");
    }
    _debugLog("[contextSet()] args", {
      slot,
      value,
      storage: thread.storage,
      threadID: thread.id(),
      taskID: threadMeta.task.id(),
      componentIdx: thread.componentIdx()
    });
    if (slot < 0 || slot >= thread.storage.length) {
      throw new Error("invalid slot for current thread");
    }
    thread.storage[slot] = value;
  }
  function contextGet(ctx) {
    const { slot } = ctx;
    if (slot === void 0) {
      throw new TypeError("missing slot");
    }
    let currentThreadMeta = _getGlobalCurrentThreadMeta(ctx.componentIdx);
    let threadMeta = currentThreadMeta ? getCurrentThread(currentThreadMeta.componentIdx, currentThreadMeta.threadID, currentThreadMeta.taskID) : void 0;
    if (!threadMeta) {
      currentThreadMeta = _getGlobalCurrentThreadMeta();
      threadMeta = currentThreadMeta ? getCurrentThread(currentThreadMeta.componentIdx, currentThreadMeta.threadID, currentThreadMeta.taskID) : void 0;
    }
    if (!threadMeta) {
      throw new Error(`missing/incomplete global current thread meta for component idx [${ctx.componentIdx}] during context get`);
    }
    const thread = threadMeta.thread;
    if (!thread) {
      throw new Error("invalid/missing current thread in metadata while getting context");
    }
    _debugLog("[contextGet()] args", {
      slot,
      storage: thread.storage,
      threadID: thread.id(),
      taskID: threadMeta.task.id(),
      componentIdx: thread.componentIdx()
    });
    if (slot < 0 || slot >= thread.storage.length) {
      throw new Error("invalid slot for current thread");
    }
    return thread.storage[slot];
  }
  const symbolDispose3 = Symbol.dispose || /* @__PURE__ */ Symbol.for("dispose");
  function _disposeHostValue(value, disposeFn) {
    if (!disposeFn) {
      if (value === null || typeof value !== "object" && typeof value !== "function") {
        return;
      }
      if (typeof Symbol.asyncDispose === "symbol" && typeof value[Symbol.asyncDispose] === "function") {
        disposeFn = value[Symbol.asyncDispose];
      } else if (typeof value[symbolDispose3] === "function") {
        disposeFn = value[symbolDispose3];
      } else {
        return;
      }
    }
    const reportErr = (err) => console.error("[jco] error while disposing discarded host value", err);
    queueMicrotask(() => {
      try {
        const res = disposeFn.call(value);
        if (res && typeof res.then === "function") {
          res.then(void 0, reportErr);
        }
      } catch (err) {
        reportErr(err);
      }
    });
  }
  const GLOBAL_COMPONENT_MEMORY_MAP = /* @__PURE__ */ new Map();
  function lookupMemoriesForComponent(args) {
    const { componentIdx: componentIdx2 } = args ?? {};
    if (args.componentIdx === void 0) {
      throw new TypeError("missing component idx");
    }
    const metas = GLOBAL_COMPONENT_MEMORY_MAP.get(componentIdx2);
    if (!metas) {
      return [];
    }
    if (args.memoryIdx === void 0) {
      return Object.values(metas);
    }
    const meta = metas[args.memoryIdx];
    return meta?.memory;
  }
  class AsyncSubtask {
    static _ID = 0n;
    static State = {
      STARTING: 0,
      STARTED: 1,
      RETURNED: 2,
      CANCELLED_BEFORE_STARTED: 3,
      CANCELLED_BEFORE_RETURNED: 4
    };
    #id;
    #state = AsyncSubtask.State.STARTING;
    #componentIdx;
    #parentTask;
    #childTask = null;
    #dropped = false;
    #cancelRequested = false;
    #memoryIdx = null;
    #lenders = null;
    #waitable = null;
    #callbackFn = null;
    #callbackFnName = null;
    #postReturnFn = null;
    #onProgressFn = null;
    #pendingEventFn = null;
    #callMetadata = {};
    #resolved = false;
    #onResolveHandlers = [];
    #onStartHandlers = [];
    #result = null;
    #resultSet = false;
    // Pending value returned by a host implementation of this (async import)
    // subtask, held so it can be disposed if the guest discards the call
    #hostPendingResult = null;
    fnName;
    target;
    isAsync;
    isManualAsync;
    // One execution slice awaited by the conditional cancel trampoline.
    cancelProgress = null;
    constructor(args) {
      if (typeof args.componentIdx !== "number") {
        throw new Error("invalid componentIdx for subtask creation");
      }
      this.#componentIdx = args.componentIdx;
      this.#id = ++AsyncSubtask._ID;
      this.fnName = args.fnName;
      if (!args.parentTask) {
        throw new Error("missing parent task during subtask creation");
      }
      this.#parentTask = args.parentTask;
      if (args.childTask) {
        this.#childTask = args.childTask;
      }
      if (args.memoryIdx) {
        this.#memoryIdx = args.memoryIdx;
      }
      if (!args.waitable) {
        throw new Error("missing/invalid waitable");
      }
      this.#waitable = args.waitable;
      if (args.callMetadata) {
        this.#callMetadata = args.callMetadata;
      }
      this.#lenders = [];
      this.target = args.target;
      this.isAsync = args.isAsync;
      this.isManualAsync = args.isManualAsync;
    }
    id() {
      return this.#id;
    }
    parentTaskID() {
      return this.#parentTask?.id();
    }
    childTaskID() {
      return this.#childTask?.id();
    }
    state() {
      return this.#state;
    }
    getWaitable() {
      return this.#waitable;
    }
    waitableRep() {
      return this.#waitable.idx();
    }
    // The handle index is allocated only when the guest gets to see the
    // subtask (an async lower that did not complete at once), and after the
    // lifted arguments have freed theirs (Canonical ABI `canon_lower`).
    ensureHandle() {
      const existing = this.#waitable.idx();
      if (existing !== null && existing !== void 0) {
        return existing;
      }
      const idx = this.#getComponentState().handles.insert(this);
      this.#waitable.setIdx(idx);
      this.#waitable.setTarget(`waitable for subtask (waitable id [${idx}], subtask internal ID [${this.id()}])`);
      return idx;
    }
    join() {
      return this.#waitable.join(...arguments);
    }
    getPendingEvent() {
      return this.#waitable.getPendingEvent(...arguments);
    }
    hasPendingEvent() {
      return this.#waitable.hasPendingEvent(...arguments);
    }
    setPendingEvent() {
      return this.#waitable.setPendingEvent(...arguments);
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    getResult() {
      if (!this.#resultSet) {
        throw new Error("subtask result has not been set");
      }
      return this.#result;
    }
    setResult(v) {
      if (this.#resultSet) {
        throw new Error("subtask result has already been set");
      }
      this.#result = v;
      this.#resultSet = true;
    }
    componentIdx() {
      return this.#componentIdx;
    }
    setChildTask(t) {
      if (!t) {
        throw new Error("cannot set missing/invalid child task on subtask");
      }
      if (this.#childTask) {
        throw new Error("child task is already set on subtask");
      }
      if (this.#parentTask === t) {
        throw new Error("parent cannot be child");
      }
      this.#childTask = t;
    }
    getChildTask(t) {
      return this.#childTask;
    }
    getParentTask() {
      return this.#parentTask;
    }
    setCallbackFn(f, name) {
      if (!f) {
        return;
      }
      if (this.#callbackFn) {
        throw new Error("callback fn can only be set once");
      }
      this.#callbackFn = f;
      this.#callbackFnName = name;
    }
    getCallbackFnName() {
      if (!this.#callbackFn) {
        return void 0;
      }
      return this.#callbackFn.name;
    }
    setPostReturnFn(f) {
      if (!f) {
        return;
      }
      if (this.#postReturnFn) {
        throw new Error("postReturn fn can only be set once");
      }
      this.#postReturnFn = f;
    }
    setOnProgressFn(f) {
      if (this.#onProgressFn) {
        throw new Error("on progress fn can only be set once");
      }
      this.#onProgressFn = f;
    }
    isNotStarted() {
      return this.#state == AsyncSubtask.State.STARTING;
    }
    cancellationRequested() {
      return this.#cancelRequested;
    }
    // Request cooperative cancellation of this subtask, on behalf of the
    // supertask (i.e. `canon subtask.cancel`).
    //
    // If the callee is another guest task, the request is delivered to it and
    // the callee confirms via `task.cancel` (or still resolves via `task.return`).
    //
    // If the callee is a host function, the pending call is treated as
    // immediately cancelled -- consistent with hosts being expected to resolve
    // cancellation promptly -- and any later host resolution is discarded
    // (see `AsyncTask#onResolve`). The host is notified of the discard by
    // disposing the pending value it returned (see `setHostPendingResult`).
    requestCancellation() {
      _debugLog("[AsyncSubtask#requestCancellation()] args", {
        componentIdx: this.#componentIdx,
        subtaskID: this.#id,
        state: this.#state,
        childTaskID: this.childTaskID(),
        fnName: this.fnName
      });
      if (this.#cancelRequested) {
        throw new Error("cancellation has already been requested for this subtask");
      }
      this.#cancelRequested = true;
      if (this.#resolved) {
        return;
      }
      if (this.#childTask) {
        this.#childTask.requestCancellation();
        return;
      }
      this.onResolve(null);
      this.#disposeHostPendingResult();
    }
    // Record the value returned by the host implementation of this subtask.
    //
    // Host imports may return a thenable that implements `Symbol.asyncDispose`
    // or `Symbol.dispose`. If the guest cancels the call before its result is
    // delivered, the result is discarded and the thenable is disposed so the
    // host can stop pending work and release anything it produced.
    setHostPendingResult(v) {
      if (v === null || typeof v !== "object" && typeof v !== "function" || typeof v.then !== "function") {
        return;
      }
      this.#hostPendingResult = v;
      if (this.#resolved && this.#state !== AsyncSubtask.State.RETURNED) {
        this.#disposeHostPendingResult();
      }
    }
    #disposeHostPendingResult() {
      const pending = this.#hostPendingResult;
      if (!pending) {
        return;
      }
      this.#hostPendingResult = null;
      _disposeHostValue(pending);
    }
    registerOnStartHandler(f) {
      this.#onStartHandlers.push(f);
    }
    onStart(args) {
      _debugLog("[AsyncSubtask#onStart()] args", {
        componentIdx: this.#componentIdx,
        subtaskID: this.#id,
        parentTaskID: this.parentTaskID(),
        fnName: this.fnName,
        args
      });
      if (this.#onProgressFn) {
        this.#onProgressFn();
      }
      this.#parentTask.notifyProgress();
      this.#state = AsyncSubtask.State.STARTED;
      let result;
      if (this.#callMetadata.startFn) {
        result = this.#callMetadata.startFn.apply(null, args?.startFnParams ?? []);
      }
      return result;
    }
    registerOnResolveHandler(f) {
      this.#onResolveHandlers.push(f);
    }
    reject(subtaskErr) {
      if (this.#resolved) {
        return;
      }
      if (this.#onProgressFn) {
        this.#onProgressFn();
      }
      if (this.#state === AsyncSubtask.State.STARTING) {
        this.#state = AsyncSubtask.State.CANCELLED_BEFORE_STARTED;
      } else if (this.#state === AsyncSubtask.State.STARTED) {
        this.#state = AsyncSubtask.State.CANCELLED_BEFORE_RETURNED;
      } else {
        throw new Error("cannot reject a completed subtask");
      }
      this.#resolved = true;
      this.#hostPendingResult = null;
      this.#parentTask.removeSubtask(this);
      this.#parentTask.reject(subtaskErr);
    }
    onResolve(subtaskValue) {
      _debugLog("[AsyncSubtask#onResolve()] args", {
        componentIdx: this.#componentIdx,
        subtaskID: this.#id,
        isAsync: this.isAsync,
        childTaskID: this.childTaskID(),
        parentTaskID: this.parentTaskID(),
        parentTaskFnName: this.#parentTask?.entryFnName(),
        fnName: this.fnName
      });
      if (this.#resolved) {
        throw new Error("subtask has already been resolved");
      }
      if (this.#onProgressFn) {
        this.#onProgressFn();
      }
      if (subtaskValue === null && this.#cancelRequested) {
        if (this.#state === AsyncSubtask.State.STARTING) {
          this.#state = AsyncSubtask.State.CANCELLED_BEFORE_STARTED;
        } else {
          if (this.#state !== AsyncSubtask.State.STARTED) {
            throw new Error("resolved subtask must have been started before cancellation");
          }
          this.#state = AsyncSubtask.State.CANCELLED_BEFORE_RETURNED;
        }
      } else {
        if (this.#state !== AsyncSubtask.State.STARTED) {
          throw new Error("resolved subtask must have been started before completion");
        }
        this.#state = AsyncSubtask.State.RETURNED;
        this.#hostPendingResult = null;
      }
      this.setResult(subtaskValue);
      for (const f of this.#onResolveHandlers) {
        try {
          f(subtaskValue);
        } catch (err) {
          console.error("error during subtask resolve handler", err);
          throw err;
        }
      }
      const callMetadata = this.getCallMetadata();
      const memory = callMetadata.memory ?? this.#parentTask?.getReturnMemory() ?? lookupMemoriesForComponent({ componentIdx: this.#parentTask?.componentIdx() })[0];
      const returned = this.#state === AsyncSubtask.State.RETURNED;
      if (returned && callMetadata && !callMetadata.returnFn && (this.isAsync || callMetadata.funcTypeIsAsync) && callMetadata.resultPtr && memory) {
        const { resultPtr, realloc } = callMetadata;
        const lowers = callMetadata.lowers;
        if (lowers && lowers.length > 0) {
          lowers[0]({
            componentIdx: this.#componentIdx,
            memory,
            realloc,
            vals: [subtaskValue],
            storagePtr: resultPtr,
            stringEncoding: callMetadata.stringEncoding
          });
        }
      }
      this.#resolved = true;
      this.#parentTask.removeSubtask(this);
      if (!this.isAsync) {
        this.deliverResolve();
        const rep2 = this.waitableRep();
        if (rep2) {
          try {
            const removed = this.#getComponentState().handles.remove(rep2);
            if (removed !== this) {
              throw new Error("unexpectedly received non-self Subtask from handle removal");
            }
            this.drop();
          } catch (err) {
            _debugLog("[AsyncSubtask#onResolve()] failed to remove subtask after sync subtask completion", err);
          }
        }
      }
    }
    getStateNumber() {
      return this.#state;
    }
    isReturned() {
      return this.#state === AsyncSubtask.State.RETURNED;
    }
    getCallMetadata() {
      return this.#callMetadata;
    }
    isResolved() {
      if (this.#state === AsyncSubtask.State.STARTING || this.#state === AsyncSubtask.State.STARTED) {
        return false;
      }
      if (this.#state === AsyncSubtask.State.RETURNED || this.#state === AsyncSubtask.State.CANCELLED_BEFORE_STARTED || this.#state === AsyncSubtask.State.CANCELLED_BEFORE_RETURNED) {
        return true;
      }
      throw new Error("unrecognized internal Subtask state [" + this.#state + "]");
    }
    addLender(handle) {
      _debugLog("[AsyncSubtask#addLender()] args", { handle });
      if (!Number.isNumber(handle)) {
        throw new Error("missing/invalid lender handle [" + handle + "]");
      }
      if (this.#lenders.length === 0 || this.isResolved()) {
        throw new Error("subtask has no lendors or has already been resolved");
      }
      handle.lends++;
      this.#lenders.push(handle);
    }
    deliverResolve() {
      _debugLog("[AsyncSubtask#deliverResolve()] args", {
        lenders: this.#lenders,
        parentTaskID: this.parentTaskID(),
        subtaskID: this.#id,
        childTaskID: this.childTaskID(),
        resolved: this.isResolved(),
        resolveDelivered: this.resolveDelivered()
      });
      const cannotDeliverResolve = this.resolveDelivered() || !this.isResolved();
      if (cannotDeliverResolve) {
        throw new Error("subtask cannot deliver resolution twice, and the subtask must be resolved");
      }
      for (const lender of this.#lenders) {
        lender.lends--;
      }
      this.#lenders = null;
    }
    resolveDelivered() {
      _debugLog("[AsyncSubtask#resolveDelivered()] args", {});
      if (this.#lenders === null && !this.isResolved()) {
        throw new Error("invalid subtask state, lenders missing and subtask has not been resolved");
      }
      return this.#lenders === null;
    }
    drop() {
      _debugLog("[AsyncSubtask#drop()] args", {
        componentIdx: this.#componentIdx,
        parentTaskID: this.#parentTask?.id(),
        parentTaskFnName: this.#parentTask?.entryFnName(),
        childTaskID: this.#childTask?.id(),
        childTaskFnName: this.#childTask?.entryFnName(),
        subtaskFnName: this.fnName
      });
      if (!this.#waitable) {
        throw new Error("missing/invalid inner waitable");
      }
      if (!this.resolveDelivered()) {
        throw new WebAssemblyRuntimeError("cannot drop a subtask which has not yet resolved");
      }
      if (this.#waitable) {
        this.#waitable.drop();
      }
      this.#dropped = true;
    }
    #getComponentState() {
      const state = getOrCreateAsyncState(this.#componentIdx);
      if (!state) {
        throw new Error("invalid/missing async state for component [" + componentIdx + "]");
      }
      return state;
    }
    getWaitableHandleIdx() {
      _debugLog("[AsyncSubtask#getWaitableHandleIdx()] args", {});
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      return this.waitableRep();
    }
  }
  function subtaskDrop(componentIdx2, subtaskWaitableRep) {
    _debugLog("[subtaskDrop()] args", { componentIdx: componentIdx2, subtaskWaitableRep });
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate.mayLeave) {
      throw new WebAssemblyRuntimeError("component is not marked as may leave, cannot drop subtask");
    }
    const subtask = cstate.handles.get(subtaskWaitableRep);
    if (!(subtask instanceof AsyncSubtask)) {
      throw new WebAssemblyRuntimeError("invalid subtask handle for drop");
    }
    cstate.handles.remove(subtaskWaitableRep);
    subtask.drop();
  }
  const ASYNC_TASKS_BY_COMPONENT_IDX = /* @__PURE__ */ new Map();
  const ASYNC_CURRENT_COMPONENT_IDXS = [];
  function getCurrentTask(componentIdx2, taskID) {
    let usedGlobal = false;
    if (componentIdx2 === void 0 || componentIdx2 === null) {
      throw new Error("missing component idx");
    }
    const taskMetas = ASYNC_TASKS_BY_COMPONENT_IDX.get(componentIdx2);
    if (taskMetas === void 0 || taskMetas.length === 0) {
      return void 0;
    }
    if (taskID) {
      return taskMetas.find((meta) => meta.task.id() === taskID);
    }
    const current = CURRENT_TASK_META[componentIdx2];
    if (current && current.taskID !== void 0) {
      const currentMeta = taskMetas.find((meta) => meta.task.id() === current.taskID);
      if (currentMeta) {
        return currentMeta;
      }
    }
    const taskMeta = taskMetas[taskMetas.length - 1];
    if (!taskMeta || !taskMeta.task) {
      return void 0;
    }
    return taskMeta;
  }
  function subtaskCancel(componentIdx2, isAsync, subtaskRep, slowOnly = false) {
    _debugLog("[subtaskCancel()] args", { componentIdx: componentIdx2, isAsync, subtaskRep });
    const state = getOrCreateAsyncState(componentIdx2);
    if (!state.mayLeave) {
      throw new WebAssemblyRuntimeError("component instance is not marked as may leave, cannot cancel subtask");
    }
    const subtask = state.handles.get(subtaskRep);
    if (!(subtask instanceof AsyncSubtask)) {
      throw new WebAssemblyRuntimeError("missing/invalid subtask [" + subtaskRep + "] specified for cancel in component instance");
    }
    if (subtask.resolveDelivered()) {
      throw new WebAssemblyRuntimeError("`subtask.cancel` called after terminal status delivered");
    }
    if (!isAsync && subtask.getWaitable().isInSet()) {
      throw new WebAssemblyRuntimeError("cannot synchronously cancel a subtask that is in a waitable set");
    }
    const finishCancel = () => {
      if (subtask.hasPendingEvent()) {
        subtask.getPendingEvent();
      }
      if (!subtask.resolveDelivered()) {
        subtask.deliverResolve();
      }
      return subtask.getStateNumber();
    };
    if (subtask.cancellationRequested()) {
      if (!slowOnly) {
        throw new WebAssemblyRuntimeError("cancellation has already been requested for this subtask");
      }
      if (subtask.isResolved()) {
        return finishCancel();
      }
      if (subtask.cancelProgress) {
        const progress = subtask.cancelProgress;
        subtask.cancelProgress = null;
        return progress.then(() => {
          if (subtask.isResolved()) {
            return finishCancel();
          }
          if (isAsync) {
            return 4294967295;
          }
          const { taskID: taskID2 } = _getGlobalCurrentThreadMeta(componentIdx2);
          const taskMeta2 = getCurrentTask(componentIdx2, taskID2);
          if (!taskMeta2 || !taskMeta2.task) {
            throw new Error("invalid/missing async task");
          }
          return taskMeta2.task.waitUntil({
            cancellable: false,
            readyFn: () => subtask.isResolved()
          }).then(finishCancel);
        });
      }
      const { taskID } = _getGlobalCurrentThreadMeta(componentIdx2);
      const taskMeta = getCurrentTask(componentIdx2, taskID);
      if (!taskMeta || !taskMeta.task) {
        throw new Error("invalid/missing async task");
      }
      return taskMeta.task.waitUntil({
        cancellable: false,
        readyFn: () => subtask.isResolved()
      }).then(finishCancel);
    }
    let cancellationWillCompleteAsync = false;
    if (!subtask.isResolved()) {
      const childTask = subtask.getChildTask();
      subtask.requestCancellation();
      if (!subtask.isResolved()) {
        if (childTask?.hasCallback()) {
          const childState = getOrCreateAsyncState(childTask.componentIdx());
          if (childState.suspendedTaskCancellable(childTask.id()) && childState.suspendedTaskReady(childTask.id())) {
            const progress = childTask.waitForProgress();
            if (!childState.resumeTaskByID(childTask.id())) {
              throw new Error("failed to resume cancelled callback task");
            }
            cancellationWillCompleteAsync = true;
            subtask.cancelProgress = progress;
          }
        }
      }
      if (!subtask.isResolved()) {
        if (isAsync) {
          return cancellationWillCompleteAsync ? 4294967294 : 4294967295;
        }
        if (!slowOnly) {
          return 4294967294;
        }
        const { taskID } = _getGlobalCurrentThreadMeta(componentIdx2);
        const taskMeta = getCurrentTask(componentIdx2, taskID);
        if (!taskMeta || !taskMeta.task) {
          throw new Error("invalid/missing async task");
        }
        return taskMeta.task.waitUntil({
          cancellable: false,
          readyFn: () => subtask.isResolved()
        }).then(finishCancel);
      }
    }
    return finishCancel();
  }
  const ASYNC_CURRENT_TASK_IDS = [];
  function clearCurrentThread(componentIdx2, taskID, opts = {}) {
    _debugLog("[clearCurrentThread()] args", { componentIdx: componentIdx2, taskID });
    if (componentIdx2 === void 0 || componentIdx2 === null) {
      throw new Error("missing/invalid component instance index while ending current task");
    }
    const tasks = ASYNC_TASKS_BY_COMPONENT_IDX.get(componentIdx2);
    if (!tasks || !Array.isArray(tasks)) {
      throw new Error("missing/invalid tasks for component instance while ending task");
    }
    if (tasks.length == 0) {
      throw new Error(`no current tasks for component instance [${componentIdx2}] while ending task`);
    }
    const taskIdx = taskID === void 0 ? tasks.length - 1 : tasks.findIndex((meta) => meta.id === taskID);
    if (taskIdx === -1) {
      return;
    }
    const taskMeta = tasks[taskIdx];
    if (!opts.preserveTask) {
      tasks.splice(taskIdx, 1);
    }
    const globalTaskIdx = ASYNC_CURRENT_TASK_IDS.lastIndexOf(taskMeta.id);
    if (globalTaskIdx !== -1) {
      ASYNC_CURRENT_TASK_IDS.splice(globalTaskIdx, 1);
      ASYNC_CURRENT_COMPONENT_IDXS.splice(globalTaskIdx, 1);
    }
    return taskMeta.task;
  }
  class FutureValue {
    #start;
    #settled;
    #hideThen = 0;
    #thenFn;
    constructor(start) {
      if (typeof start !== "function") {
        throw new TypeError("future start operation must be a function");
      }
      this.#start = start;
      this.#thenFn = this.#then.bind(this);
    }
    get then() {
      return this.#hideThen === 0 ? this.#thenFn : void 0;
    }
    #read() {
      if (!this.#settled) {
        this.#settled = Promise.resolve().then(this.#start);
      }
      return this.#settled;
    }
    resolveAsValue(resolve2) {
      this.#hideThen++;
      try {
        resolve2(this);
      } finally {
        this.#hideThen--;
      }
    }
    #deliver(resolve2, value) {
      if (value instanceof FutureValue) {
        value.resolveAsValue(resolve2);
        return;
      }
      resolve2(value);
    }
    #then(resolve2, reject2) {
      return this.#read().then(
        (box) => this.#deliver(resolve2, box.value),
        reject2
      );
    }
  }
  function _postReturnTrap(componentIdx2, err) {
    if (!(err instanceof WebAssemblyRuntimeError)) {
      const message = /call stack|stack overflow|too much recursion/i.test(err?.message ?? "") ? "wasm trap: call stack exhausted" : "wasm trap: uncaught exception propagated out of component";
      err = new WebAssemblyRuntimeError(message, { cause: err });
    }
    getOrCreateAsyncState(componentIdx2).markTrapped(err);
    return err;
  }
  function _recordTrap(componentIdx2, err, convertsRangeErrors = false) {
    if (convertsRangeErrors && err instanceof RangeError) {
      err = new WebAssemblyRuntimeError("out of bounds memory access");
    }
    if (err instanceof WebAssemblyRuntimeError) {
      const idx = componentIdx2 ?? CURRENT_TASK_META.current?.componentIdx;
      if (idx !== void 0 && idx !== null) {
        getOrCreateAsyncState(idx).markTrapped(err);
      }
    }
    return err;
  }
  const ASYNC_DETERMINISM = "random";
  const _coinFlip = () => {
    return Math.random() > 0.5;
  };
  const ASYNC_EVENT_CODE = {
    NONE: 0,
    SUBTASK: 1,
    STREAM_READ: 2,
    STREAM_WRITE: 3,
    FUTURE_READ: 4,
    FUTURE_WRITE: 5,
    TASK_CANCELLED: 6
  };
  function _withGlobalCurrentThreadMeta(args) {
    _debugLog("[_withGlobalCurrentThreadMeta()] args", args);
    if (!args) {
      throw new TypeError("args missing");
    }
    if (args.taskID === void 0) {
      throw new TypeError("missing task ID");
    }
    if (args.threadID === void 0) {
      throw new TypeError("missing thread ID");
    }
    if (args.componentIdx === void 0) {
      throw new TypeError("missing component idx");
    }
    if (!args.fn) {
      throw new TypeError("missing fn");
    }
    const { taskID, threadID, componentIdx: componentIdx2, fn } = args;
    const previous = CURRENT_TASK_META[componentIdx2] ?? null;
    const previousCurrent = CURRENT_TASK_META.current ?? null;
    try {
      CURRENT_TASK_META.current = CURRENT_TASK_META[componentIdx2] = { threadID, taskID, componentIdx: componentIdx2 };
      return fn();
    } catch (err) {
      _debugLog("error while executing sync callee/callback", {
        ...args,
        err
      });
      throw err;
    } finally {
      CURRENT_TASK_META[componentIdx2] = previous;
      CURRENT_TASK_META.current = previousCurrent;
    }
  }
  function _withGlobalCurrentThreadMetaAsync(args) {
    _debugLog("[_withGlobalCurrentThreadMetaAsync()] args", args);
    if (!args) {
      throw new TypeError("args missing");
    }
    if (args.taskID === void 0) {
      throw new TypeError("missing task ID");
    }
    if (args.threadID === void 0) {
      throw new TypeError("missing thread ID");
    }
    if (args.componentIdx === void 0) {
      throw new TypeError("missing component idx");
    }
    if (!args.fn) {
      throw new TypeError("missing fn");
    }
    const { taskID, threadID, componentIdx: componentIdx2, fn } = args;
    const previous = CURRENT_TASK_META[componentIdx2] ?? null;
    const previousCurrent = CURRENT_TASK_META.current ?? null;
    let result;
    try {
      CURRENT_TASK_META.current = CURRENT_TASK_META[componentIdx2] = { taskID, threadID, componentIdx: componentIdx2 };
      result = fn();
    } catch (err) {
      _debugLog("error while executing sync callee/callback", {
        ...args,
        err
      });
      CURRENT_TASK_META[componentIdx2] = previous;
      CURRENT_TASK_META.current = previousCurrent;
      throw err;
    }
    if (result === null || typeof result !== "object" && typeof result !== "function" || typeof result.then !== "function") {
      CURRENT_TASK_META[componentIdx2] = previous;
      CURRENT_TASK_META.current = previousCurrent;
      return result;
    }
    return (async () => {
      try {
        return await result;
      } catch (err) {
        _debugLog("error while executing async callee/callback", {
          ...args,
          err
        });
        throw err;
      } finally {
        if (CURRENT_TASK_META[componentIdx2]?.threadID === threadID && CURRENT_TASK_META[componentIdx2]?.taskID === taskID) {
          CURRENT_TASK_META[componentIdx2] = null;
        }
        if (CURRENT_TASK_META.current?.threadID === threadID && CURRENT_TASK_META.current?.taskID === taskID) {
          CURRENT_TASK_META.current = null;
        }
      }
    })();
  }
  class AsyncTask {
    static _ID = 0n;
    // Ids for the implicit threads of host (-1) tasks, which have no
    // component instance thread table (see `addThread`).
    static _HOST_THREAD_ID = 0;
    static State = {
      INITIAL: "initial",
      CANCELLED: "cancelled",
      CANCEL_PENDING: "cancel-pending",
      CANCEL_DELIVERED: "cancel-delivered",
      RESOLVED: "resolved"
    };
    static BlockResult = {
      CANCELLED: "block.cancelled",
      NOT_CANCELLED: "block.not-cancelled"
    };
    #id;
    #componentIdx;
    #state;
    #isAsync;
    #isManualAsync;
    #callingWasmExport = true;
    #lockFreeEntry = false;
    #preserveFutureResult;
    #entryFnName = null;
    #onResolveHandlers = [];
    #progressWaiters = [];
    #completionPromise = null;
    #completionValue;
    #completionReady = false;
    #settleCompletionPromise;
    #rejected = false;
    #exitPromise = null;
    #onExitHandlers = [];
    #memoryIdx = null;
    #memory = null;
    #callbackFn = null;
    #callbackFnName = null;
    #postReturnFn = null;
    #getCalleeParamsFn = null;
    #calleeIsAsync = null;
    #admissionTicket = null;
    #funcTypeIsAsync = false;
    #returnResultTypeIdx = null;
    #stringEncoding = null;
    #parentSubtask = null;
    #errHandling;
    #backpressurePromise;
    #backpressureWaiters = 0n;
    #returnLowerFns = null;
    #resourceScopeId;
    #resourceBorrowCount = 0;
    #resourceLenders = [];
    #resourceScopeExited = false;
    #subtasks = [];
    // Threads owned by this task, indexed by their task-scoped
    // thread id (see AsyncThread -- index 0 is always the task's
    // implicit thread, created alongside it).
    #threads = [];
    #entered = false;
    #exited = false;
    #errored = null;
    cancelled = false;
    cancelRequested = false;
    alwaysTaskReturn = false;
    returnCalls = 0;
    tmpRetI64HighBits = 0 | 0;
    constructor(opts) {
      this.#id = ++AsyncTask._ID;
      this.#resourceScopeId = ++RESOURCE_SCOPE_ID;
      RESOURCE_SCOPE_TASKS.set(this.#resourceScopeId, this);
      if (opts?.componentIdx === void 0) {
        throw new TypeError("missing component id during task creation");
      }
      this.#componentIdx = opts.componentIdx;
      this.#state = AsyncTask.State.INITIAL;
      this.#isAsync = opts?.isAsync ?? false;
      this.#isManualAsync = opts?.isManualAsync ?? false;
      this.#preserveFutureResult = opts?.preserveFutureResult ?? false;
      this.#entryFnName = opts.entryFnName;
      this.#callingWasmExport = opts?.callingWasmExport !== false;
      const {
        promise: completionPromise,
        resolve: resolveCompletionPromise,
        reject: rejectCompletionPromise
      } = promiseWithResolvers();
      this.#completionPromise = completionPromise;
      completionPromise.catch(() => {
      });
      let completionSettled = false;
      const settleCompletionPromise = () => {
        if (completionSettled || !this.#completionReady) {
          return;
        }
        completionSettled = true;
        if (this.#errored !== null) {
          rejectCompletionPromise(this.#errored);
        } else if (this.#rejected) {
          rejectCompletionPromise(this.#completionValue);
        } else if (this.#preserveFutureResult && this.#completionValue instanceof FutureValue) {
          this.#completionValue.resolveAsValue(resolveCompletionPromise);
        } else {
          resolveCompletionPromise(this.#completionValue);
        }
      };
      this.#settleCompletionPromise = settleCompletionPromise;
      this.#onResolveHandlers.push((results) => {
        if (this.#parentSubtask !== null) {
          return;
        }
        if (!this.#isAsync && !this.#isManualAsync) {
          return;
        }
        this.#completionValue = results;
        this.#completionReady = true;
      });
      const {
        promise: exitPromise,
        resolve: resolveExitPromise,
        reject: rejectExitPromise
      } = promiseWithResolvers();
      this.#exitPromise = exitPromise;
      this.#onExitHandlers.push(() => {
        if (this.#parentSubtask === null && (this.#isAsync || this.#isManualAsync)) {
          settleCompletionPromise();
        }
        resolveExitPromise();
      });
      if (opts.callbackFn) {
        this.#callbackFn = opts.callbackFn;
      }
      if (opts.callbackFnName) {
        this.#callbackFnName = opts.callbackFnName;
      }
      if (opts.getCalleeParamsFn) {
        this.#getCalleeParamsFn = opts.getCalleeParamsFn;
      }
      if (opts.stringEncoding) {
        this.#stringEncoding = opts.stringEncoding;
      }
      if (opts.parentSubtask) {
        this.#parentSubtask = opts.parentSubtask;
      }
      if (opts.errHandling) {
        this.#errHandling = opts.errHandling;
      }
    }
    taskState() {
      return this.#state;
    }
    id() {
      return this.#id;
    }
    componentIdx() {
      return this.#componentIdx;
    }
    entryFnName() {
      return this.#entryFnName;
    }
    resourceScopeId() {
      return this.#resourceScopeId;
    }
    addBorrowedHandle() {
      if (this.#resourceScopeExited) {
        throw new Error("cannot add a borrow to an exited resource scope");
      }
      this.#resourceBorrowCount++;
    }
    removeBorrowedHandle() {
      if (this.#resourceBorrowCount === 0) {
        throw new Error("resource borrow count underflow");
      }
      this.#resourceBorrowCount--;
    }
    addResourceLender(table, handle) {
      if (this.#resourceScopeExited) {
        throw new Error("cannot add a lender to an exited resource scope");
      }
      this.#resourceLenders.push({ table, handle });
    }
    validateResourceBorrowScope() {
      if (this.#resourceScopeExited) {
        return;
      }
      if (this.#resourceBorrowCount !== 0) {
        throw new WebAssemblyRuntimeError("borrow handles still remain at the end of the call");
      }
      for (const { table, handle } of this.#resourceLenders) {
        const idx = handle << 1;
        const lendCount = table[idx];
        if (!Number.isInteger(lendCount) || lendCount <= 0 || lendCount >= 2 ** 30) {
          throw new Error("invalid resource lender state at scope exit");
        }
        table[idx] = lendCount - 1;
      }
      this.#resourceLenders = [];
      this.#resourceScopeExited = true;
      RESOURCE_SCOPE_TASKS.delete(this.#resourceScopeId);
    }
    completionPromise() {
      return this.#completionPromise;
    }
    settleCompletion() {
      this.#settleCompletionPromise();
    }
    exitPromise() {
      return this.#exitPromise;
    }
    waitForProgress() {
      const { promise: promise2, resolve: resolve2 } = promiseWithResolvers();
      this.#progressWaiters.push(resolve2);
      return promise2;
    }
    notifyProgress() {
      const waiters = this.#progressWaiters;
      this.#progressWaiters = [];
      for (const resolve2 of waiters) {
        resolve2();
      }
    }
    isAsync() {
      return this.#isAsync;
    }
    isManualAsync() {
      return this.#isManualAsync;
    }
    isSync() {
      return !this.isAsync();
    }
    getErrHandling() {
      return this.#errHandling;
    }
    hasCallback() {
      return this.#callbackFn !== null;
    }
    getReturnMemoryIdx() {
      return this.#memoryIdx;
    }
    setReturnMemoryIdx(idx) {
      if (idx === null) {
        return;
      }
      this.#memoryIdx = idx;
    }
    getReturnMemory() {
      return this.#memory;
    }
    setReturnMemory(m) {
      if (m === null) {
        return;
      }
      this.#memory = m;
    }
    setReturnLowerFns(fns) {
      this.#returnLowerFns = fns;
    }
    getReturnLowerFns() {
      return this.#returnLowerFns;
    }
    calleeIsAsync() {
      return this.#calleeIsAsync === true;
    }
    setCalleeIsAsync(value) {
      if (typeof value !== "boolean") {
        throw new TypeError("callee async state must be a boolean");
      }
      this.#calleeIsAsync = value;
    }
    setParentSubtask(subtask) {
      if (!subtask || !(subtask instanceof AsyncSubtask)) {
        return;
      }
      if (this.#parentSubtask) {
        throw new Error("parent subtask can only be set once");
      }
      this.#parentSubtask = subtask;
    }
    getParentSubtask() {
      return this.#parentSubtask;
    }
    // Registers a newly-created thread as belonging to this task
    // and assigns it its real, *component-instance-scoped* id
    // (`Task.register_thread` in the canonical ABI) -- threads
    // are addressed instance-wide (not per-task) so that a
    // thread of one task can target a thread of another, e.g.
    // via `thread.resume-later`.
    addThread(thread) {
      if (this.#componentIdx === -1) {
        thread.setId(++AsyncTask._HOST_THREAD_ID);
        this.#threads.push(thread);
        return thread;
      }
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      thread.setId(cstate.threads.insert(thread));
      this.#threads.push(thread);
      return thread;
    }
    #checkThreadExit() {
      if (this.#threads.length === 1 && !this.isResolvedState() && !this.isRejected()) {
        const err = new WebAssemblyRuntimeError(`(component [${this.#componentIdx}]) task [${this.#id}] exited without resolution`);
        throw this.#componentIdx === -1 ? err : _recordTrap(this.#componentIdx, err);
      }
    }
    // Unregisters a thread that has finished running
    // (`Task.unregister_thread`), freeing its instance-scoped id.
    removeThread(thread) {
      this.#checkThreadExit();
      this.settleCompletion();
      if (this.#componentIdx !== -1) {
        const cstate = getOrCreateAsyncState(this.#componentIdx);
        cstate.threads.remove(thread.id());
      }
      this.#threads = this.#threads.filter((t) => t !== thread);
      if (this.#exited && this.#threads.length === 0) {
        clearCurrentThread(this.#componentIdx, this.#id);
      }
    }
    // The thread created alongside this task (always the first
    // one registered). Used by task-level callback dispatch and
    // exit cleanup, which operate on the task rather than an
    // explicitly identified thread.
    defaultThread() {
      return this.#threads[0];
    }
    // TODO(threads): this is very inefficient, we can pass along a root task,
    // and ideally do not need this once thread support is in place
    getRootTask() {
      let currentSubtask = this.getParentSubtask();
      let task = this;
      while (currentSubtask) {
        task = currentSubtask.getParentTask();
        currentSubtask = task.getParentSubtask();
      }
      return task;
    }
    setPostReturnFn(f) {
      if (!f) {
        return;
      }
      if (this.#postReturnFn) {
        throw new Error("postReturn fn can only be set once");
      }
      this.#postReturnFn = f;
    }
    setCallbackFn(f, name) {
      if (!f) {
        return;
      }
      if (this.#callbackFn) {
        throw new Error("callback fn can only be set once");
      }
      this.#callbackFn = f;
      this.#callbackFnName = name;
    }
    getCallbackFnName() {
      if (!this.#callbackFnName) {
        return void 0;
      }
      return this.#callbackFnName;
    }
    runCallbackFn(...args) {
      if (!this.#callbackFn) {
        throw new Error("no callback function has been set for task");
      }
      if (this.#callbackFn._jcoMaySuspend === false) {
        return _withGlobalCurrentThreadMeta({
          taskID: this.#id,
          threadID: this.defaultThread().id(),
          componentIdx: this.#componentIdx,
          fn: () => this.#callbackFn.apply(null, args)
        });
      }
      return _withGlobalCurrentThreadMetaAsync({
        taskID: this.#id,
        threadID: this.defaultThread().id(),
        componentIdx: this.#componentIdx,
        fn: () => {
          return this.#callbackFn.apply(null, args);
        }
      });
    }
    getCalleeParams() {
      if (!this.#getCalleeParamsFn) {
        throw new Error("missing/invalid getCalleeParamsFn");
      }
      return this.#getCalleeParamsFn();
    }
    // Legacy manually-async exports are sync-typed in the component
    // but use JSPI precisely so their guest stack may suspend.
    // Canonical ABI: only sync-typed callees may not block (`canon_lift`);
    // an async-lifted callee may, even when called through a sync lowering.
    mayBlock() {
      return this.isAsync() || this.isManualAsync() || this.isResolvedState() || this.#funcTypeIsAsync;
    }
    // (an async-typed function may block however it was lifted)
    setFuncTypeIsAsync(v) {
      this.#funcTypeIsAsync = v;
    }
    // The interned result type of the task's function (checked by `task.return`)
    setReturnResultTypeIdx(v) {
      this.#returnResultTypeIdx = v;
    }
    returnResultTypeIdx() {
      return this.#returnResultTypeIdx;
    }
    mayEnter(task) {
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      if (cstate.hasBackpressure()) {
        _debugLog("[AsyncTask#mayEnter()] disallowed due to backpressure", { taskID: this.#id });
        return false;
      }
      if (!cstate.callingSyncImport()) {
        _debugLog("[AsyncTask#mayEnter()] disallowed due to sync import call", { taskID: this.#id });
        return false;
      }
      const callingSyncExportWithSyncPending = cstate.callingSyncExport && !task.isAsync;
      if (!callingSyncExportWithSyncPending) {
        _debugLog("[AsyncTask#mayEnter()] disallowed due to sync export w/ sync pending", { taskID: this.#id });
        return false;
      }
      return true;
    }
    enterSync() {
      if (this.needsExclusiveLock()) {
        const cstate = getOrCreateAsyncState(this.#componentIdx);
        if (!cstate.isExclusivelyLocked()) {
          cstate.exclusiveLock(this.#id);
        } else {
          this.#lockFreeEntry = true;
          _debugLog("[AsyncTask#enterSync()] entering without exclusive lock", {
            taskID: this.#id,
            componentIdx: this.#componentIdx
          });
        }
      }
      return true;
    }
    tryEnter() {
      if (this.#entered) {
        throw new Error(`task with ID [${this.#id}] should not be entered twice`);
      }
      if (this.deliverPendingCancel({ cancellable: true })) {
        this.cancel();
        return false;
      }
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      if (this.isSync()) {
        this.#entered = true;
        return true;
      }
      if (cstate.hasBackpressure()) {
        return null;
      }
      if (cstate.hasPendingAdmissions()) {
        return null;
      }
      if (this.needsExclusiveLock()) {
        if (cstate.isExclusivelyLocked()) {
          return null;
        }
        cstate.exclusiveLock(this.#id);
      }
      if (this.deliverPendingCancel({ cancellable: true })) {
        cstate.exclusiveRelease(this.#id);
        this.cancel();
        return false;
      }
      this.#entered = true;
      return true;
    }
    enterHost() {
      if (this.#entered) {
        throw new Error(`task with ID [${this.#id}] should not be entered twice`);
      }
      if (this.deliverPendingCancel({ cancellable: true })) {
        this.cancel();
        return false;
      }
      getOrCreateAsyncState(this.#componentIdx);
      this.#entered = true;
      const parentTask = this.#parentSubtask?.getParentTask();
      if (parentTask?.taskState() === AsyncTask.State.CANCEL_DELIVERED || parentTask && !parentTask.hasCallback()) {
        parentTask.notifyProgress();
      }
      return this.#entered;
    }
    async enter(opts) {
      _debugLog("[AsyncTask#enter()] args", {
        taskID: this.#id,
        componentIdx: this.#componentIdx,
        subtaskID: this.getParentSubtask()?.id(),
        args: opts,
        entryFnName: this.#entryFnName
      });
      if (opts?.isHost) {
        return this.enterHost();
      }
      if (this.#entered) {
        throw new Error(`task with ID [${this.#id}] should not be entered twice`);
      }
      if (this.deliverPendingCancel({ cancellable: true })) {
        this.cancel();
        return false;
      }
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      if (this.isSync()) {
        this.#entered = true;
        if (this.#isManualAsync) {
          if (this.needsExclusiveLock()) {
            await cstate.acquireExclusiveLock(this.#id);
          }
        }
        return this.#entered;
      }
      const ticket = cstate.takeAdmissionTicket(this.#id);
      this.#admissionTicket = ticket;
      let entered = false;
      try {
        entered = await this.#enterQueued(cstate, ticket);
        return entered;
      } finally {
        if (!entered) {
          this.endFirstSlice();
        }
      }
    }
    // The first slice of this task ended (it returned, blocked or trapped):
    // the next entry into the instance may be admitted (Canonical ABI
    // `Store.invoke` runs a call until it first blocks or returns).
    endFirstSlice() {
      const ticket = this.#admissionTicket;
      if (ticket === null) {
        return;
      }
      this.#admissionTicket = null;
      getOrCreateAsyncState(this.#componentIdx).releaseAdmissionTicket(ticket);
    }
    async #enterQueued(cstate, ticket) {
      await cstate.waitForAdmissionTurn(ticket);
      if (this.isResolvedState() || this.isCancelled()) {
        return false;
      }
      while (true) {
        if (cstate.hasBackpressure()) {
          cstate.addBackpressureWaiter();
          const result = await this.waitUntil({
            readyFn: () => {
              return !cstate.hasBackpressure();
            },
            cancellable: true
          });
          cstate.removeBackpressureWaiter();
          if (!result || this.isCancelled()) {
            if (!this.isResolvedState()) {
              this.cancel();
            }
            return false;
          }
        }
        if (this.needsExclusiveLock()) {
          await cstate.acquireExclusiveLock(this.#id);
          if (cstate.hasBackpressure()) {
            cstate.exclusiveRelease(this.#id);
            continue;
          }
        }
        break;
      }
      try {
        cstate.throwIfInterrupted();
      } catch (err) {
        cstate.exclusiveRelease(this.#id);
        this.setErrored(err);
        return false;
      }
      if (this.isResolvedState() || this.isCancelled()) {
        cstate.exclusiveRelease(this.#id);
        return false;
      }
      if (this.deliverPendingCancel({ cancellable: true })) {
        cstate.exclusiveRelease(this.#id);
        this.cancel();
        return false;
      }
      this.#entered = true;
      return this.#entered;
    }
    isRunningState() {
      return this.#state !== AsyncTask.State.RESOLVED;
    }
    isResolvedState() {
      return this.#state === AsyncTask.State.RESOLVED;
    }
    isResolved() {
      return this.#state === AsyncTask.State.RESOLVED;
    }
    isExited() {
      return this.#exited;
    }
    async waitUntil(opts) {
      const { readyFn, cancellable } = opts;
      _debugLog("[AsyncTask#waitUntil()] args", { taskID: this.#id, args: { cancellable } });
      const keepGoing = await this.suspendUntil({
        readyFn,
        cancellable
      });
      return keepGoing;
    }
    async yieldUntil(opts) {
      const { readyFn, cancellable } = opts;
      _debugLog("[AsyncTask#yieldUntil()]", {
        taskID: this.#id,
        args: {
          cancellable
        },
        componentIdx: this.#componentIdx
      });
      const keepGoing = await this.immediateSuspend({ readyFn, cancellable });
      if (keepGoing) {
        return {
          code: ASYNC_EVENT_CODE.NONE,
          payload0: 0,
          payload1: 0
        };
      }
      return {
        code: ASYNC_EVENT_CODE.TASK_CANCELLED,
        payload0: 0,
        payload1: 0
      };
    }
    async suspendUntil(opts) {
      const { cancellable, readyFn } = opts;
      _debugLog("[AsyncTask#suspendUntil()] args", {
        taskID: this.#id,
        args: {
          cancellable
        },
        componentIdx: this.#componentIdx
      });
      const pendingCancelled = this.deliverPendingCancel({ cancellable });
      if (pendingCancelled) {
        return false;
      }
      const completed = await this.immediateSuspendUntil({ readyFn, cancellable });
      return completed;
    }
    suspendUntilCallback(opts, onResume) {
      const { cancellable, readyFn } = opts;
      if (this.deliverPendingCancel({ cancellable })) {
        onResume(false);
        return;
      }
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      cstate.suspendTask({
        task: this,
        cancellable,
        readyFn: () => {
          if (cancellable && this.#state === AsyncTask.State.CANCEL_PENDING) {
            return true;
          }
          return readyFn();
        },
        onResume: (keepGoing) => {
          if (keepGoing && this.deliverPendingCancel({ cancellable })) {
            keepGoing = false;
          }
          onResume(keepGoing);
        }
      });
    }
    // TODO(threads): equivalent to thread.suspend_until()
    async immediateSuspendUntil(opts) {
      const { cancellable, readyFn } = opts;
      _debugLog("[AsyncTask#immediateSuspendUntil()] args", {
        args: {
          cancellable,
          readyFn
        },
        taskID: this.#id,
        componentIdx: this.#componentIdx
      });
      const ready = readyFn();
      if (ready && ASYNC_DETERMINISM === "random") {
        const coinFlip = _coinFlip();
        if (coinFlip) {
          return true;
        }
      }
      const keepGoing = await this.immediateSuspend({ cancellable, readyFn });
      return keepGoing;
    }
    async immediateSuspend(opts) {
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      const thread = this.#entered ? cstate.threads.get(_getGlobalCurrentThreadMeta(this.#componentIdx).threadID) : this.defaultThread();
      if (!thread || thread.task() !== this) {
        throw new Error("invalid current thread for wait");
      }
      return thread.suspend({ ...opts, releaseLock: false });
    }
    deliverPendingCancel(opts) {
      const { cancellable } = opts;
      _debugLog("[AsyncTask#deliverPendingCancel()]", {
        args: { cancellable },
        taskID: this.#id,
        componentIdx: this.#componentIdx
      });
      if (cancellable && this.#state === AsyncTask.State.CANCEL_PENDING) {
        this.#state = AsyncTask.State.CANCEL_DELIVERED;
        return true;
      }
      return false;
    }
    isCancelled() {
      return this.cancelled;
    }
    cancellationRequested() {
      return this.cancelRequested;
    }
    cancellationPending() {
      return this.#state === AsyncTask.State.CANCEL_PENDING;
    }
    // Request cooperative cancellation of this task, called on behalf of a
    // supertask performing `subtask.cancel` on the subtask this task backs.
    //
    // The request is delivered at this task's next cancellable wait
    // (see suspendUntil/immediateSuspend), at which point the task is
    // expected to acknowledge via `task.cancel` or still resolve via
    // `task.return`.
    requestCancellation() {
      _debugLog("[AsyncTask#requestCancellation()] args", {
        taskID: this.#id,
        componentIdx: this.#componentIdx,
        state: this.#state
      });
      if (this.isResolvedState() || this.cancelRequested) {
        return;
      }
      this.cancelRequested = true;
      if (this.#state === AsyncTask.State.INITIAL) {
        this.#state = AsyncTask.State.CANCEL_PENDING;
        if (!this.#entered) {
          this.deliverPendingCancel({ cancellable: true });
          this.cancel();
          const cstate = getOrCreateAsyncState(this.#componentIdx);
          cstate.resumeTaskByID(this.#id);
          cstate.cancelExclusiveLockWaiter(this.#id);
          this.exit({ skipExclusiveLockCheck: true });
          return;
        }
      }
      getOrCreateAsyncState(this.#componentIdx).runTickLoop();
    }
    cancel(args) {
      _debugLog("[AsyncTask#cancel()] args", {});
      if (this.taskState() !== AsyncTask.State.CANCEL_DELIVERED) {
        throw new Error("`task.cancel` called by task which has not been cancelled");
      }
      this.validateResourceBorrowScope();
      this.cancelled = true;
      this.onResolve(args?.error ?? null);
      this.#state = AsyncTask.State.RESOLVED;
      if (!this.#entered) {
        this.notifyProgress();
      }
    }
    onResolve(taskValue) {
      const handlers = this.#onResolveHandlers;
      this.#onResolveHandlers = [];
      for (const f of handlers) {
        try {
          f(taskValue);
        } catch (err) {
          _debugLog("[AsyncTask#onResolve] error during task resolve handler", err);
          throw err;
        }
      }
      if (this.#rejected) {
        this.#parentSubtask?.reject(taskValue);
        return;
      }
      const parentSubtaskPending = this.#parentSubtask && !this.#parentSubtask.isResolved();
      const taskReturned = !this.isCancelled();
      if (parentSubtaskPending && taskReturned) {
        const meta = this.#parentSubtask.getCallMetadata();
        if (meta.returnFn && !meta.returnFnCalled) {
          _debugLog("[AsyncTask#onResolve()] running returnFn", {
            componentIdx: this.#componentIdx,
            taskID: this.#id,
            subtaskID: this.#parentSubtask.id()
          });
          const callerTask = this.#parentSubtask.getParentTask();
          _withGlobalCurrentThreadMeta({
            taskID: callerTask.id(),
            threadID: meta.callerThreadID,
            componentIdx: callerTask.componentIdx(),
            fn: () => meta.returnFn.apply(null, [taskValue, meta.resultPtr])
          });
          meta.returnFnCalled = true;
        }
      }
      if (this.#postReturnFn && taskReturned) {
        _debugLog("[AsyncTask#onResolve()] running post return ", {
          componentIdx: this.#componentIdx,
          taskID: this.#id
        });
        try {
          _withGlobalCurrentThreadMeta({
            taskID: this.#id,
            threadID: this.defaultThread().id(),
            componentIdx: this.#componentIdx,
            fn: () => this.#postReturnFn(taskValue)
          });
        } catch (err) {
          err = _postReturnTrap(this.#componentIdx, err);
          this.reject(err);
          throw err;
        }
      }
      if (parentSubtaskPending) {
        this.#parentSubtask.onResolve(taskValue);
      }
    }
    registerOnResolveHandler(f) {
      this.#onResolveHandlers.push(f);
    }
    isRejected() {
      return this.#rejected;
    }
    isErrored() {
      return this.#errored;
    }
    setErrored(err) {
      if (this.#errored === null) {
        this.#errored = err;
      }
    }
    reject(taskErr) {
      _debugLog("[AsyncTask#reject()] args", {
        componentIdx: this.#componentIdx,
        taskID: this.#id,
        parentSubtask: this.#parentSubtask,
        parentSubtaskID: this.#parentSubtask?.id(),
        entryFnName: this.entryFnName(),
        callbackFnName: this.#callbackFnName,
        errMsg: taskErr.message
      });
      this.setErrored(taskErr);
      if (this.#rejected) {
        return;
      }
      if (this.isResolvedState()) {
        this.#rejected = true;
        this.#errored = taskErr;
        const parentTask = this.#parentSubtask?.getParentTask();
        if (parentTask) {
          parentTask.reject(taskErr);
        }
        return;
      }
      this.#rejected = true;
      this.cancelRequested = true;
      this.#state = AsyncTask.State.CANCEL_PENDING;
      const cancelled = this.deliverPendingCancel({ cancellable: true });
      this.cancel({ error: taskErr });
    }
    resolve(results) {
      _debugLog("[AsyncTask#resolve()] args", {
        componentIdx: this.#componentIdx,
        taskID: this.#id,
        entryFnName: this.entryFnName(),
        callbackFnName: this.#callbackFnName
      });
      if (this.#state === AsyncTask.State.RESOLVED) {
        if (this.#errored !== null) {
          throw this.#errored;
        }
        throw new Error(`(component [${this.#componentIdx}]) task [${this.#id}]  is already resolved (did you forget to wait for an import?)`);
      }
      this.validateResourceBorrowScope();
      this.#state = AsyncTask.State.RESOLVED;
      switch (results.length) {
        case 0:
          this.onResolve(void 0);
          break;
        case 1:
          this.onResolve(results[0]);
          break;
        default:
          _debugLog("[AsyncTask#resolve()] unexpected number of results", {
            componentIdx: this.#componentIdx,
            results,
            taskID: this.#id,
            subtaskID: this.#parentSubtask?.id(),
            entryFnName: this.#entryFnName,
            callbackFnName: this.#callbackFnName
          });
          throw new Error("unexpected number of results");
      }
    }
    exit(args) {
      _debugLog("[AsyncTask#exit()]", {
        componentIdx: this.#componentIdx,
        taskID: this.#id
      });
      this.endFirstSlice();
      if (this.#exited) {
        throw new Error("task has already exited");
      }
      this.#checkThreadExit();
      this.validateResourceBorrowScope();
      const state = this.#componentIdx === -1 ? null : getOrCreateAsyncState(this.#componentIdx);
      if (!state && this.#componentIdx !== -1) {
        throw new Error("missing async state for component [" + this.#componentIdx + "]");
      }
      if (state && !args?.skipExclusiveLockCheck && !this.#lockFreeEntry) {
        if (this.needsExclusiveLock() && !state.exclusivelyLockedBy(this.#id)) {
          throw new Error(`task [${this.#id}] exit: component [${this.#componentIdx}] should have been exclusively locked by it`);
        }
      }
      if (state) {
        state.exclusiveRelease(this.#id);
      }
      this.notifyProgress();
      for (const f of this.#onExitHandlers) {
        try {
          f();
        } catch (err) {
          console.error("error during task exit handler", err);
          throw err;
        }
      }
      this.#exited = true;
      this.removeThread(this.defaultThread());
      if (this.#threads.length > 0) {
        clearCurrentThread(this.#componentIdx, this.#id, { preserveTask: true });
      }
    }
    needsExclusiveLock() {
      if (this.#componentIdx === -1) {
        return false;
      }
      if (!this.#callingWasmExport) {
        return false;
      }
      if (!this.#funcTypeIsAsync) {
        return false;
      }
      return !this.#isAsync || this.hasCallback() || this.#calleeIsAsync === false;
    }
    createSubtask(args) {
      _debugLog("[AsyncTask#createSubtask()] args", args);
      const { componentIdx: componentIdx2, childTask, callMetadata, fnName, isAsync, isManualAsync } = args;
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      if (!cstate) {
        throw new Error(`invalid/missing async state for component idx [${componentIdx2}]`);
      }
      const waitable = new Waitable({
        componentIdx: this.#componentIdx,
        target: `subtask (internal ID [${this.#id}])`
      });
      const newSubtask = new AsyncSubtask({
        componentIdx: componentIdx2,
        childTask,
        parentTask: this,
        callMetadata,
        isAsync,
        isManualAsync,
        fnName,
        waitable
      });
      this.#subtasks.push(newSubtask);
      newSubtask.setTarget(`subtask (internal ID [${newSubtask.id()}], waitable [${waitable.idx()}], component [${componentIdx2}])`);
      return newSubtask;
    }
    getLatestSubtask() {
      return this.#subtasks.at(-1);
    }
    getSubtaskByWaitableRep(rep2) {
      if (rep2 === void 0) {
        throw new TypeError("missing rep");
      }
      return this.#subtasks.find((s) => s.waitableRep() === rep2);
    }
    currentSubtask() {
      _debugLog("[AsyncTask#currentSubtask()]");
      if (this.#subtasks.length === 0) {
        return void 0;
      }
      return this.#subtasks.at(-1);
    }
    removeSubtask(subtask) {
      if (this.#subtasks.length === 0) {
        throw new Error("cannot end current subtask: no current subtask");
      }
      this.#subtasks = this.#subtasks.filter((t) => t !== subtask);
      return subtask;
    }
  }
  class AsyncThread {
    static State = {
      // Explicitly spawned (`thread.new-indirect`) threads start
      // here; the implicit thread of a task skips straight to
      // RUNNING since it is the task's own entry.
      NOT_STARTED: "not-started",
      RUNNING: "running",
      COMPLETED: "completed"
    };
    // Component-instance-scoped id (the canonical ABI's
    // `Thread.index`) -- globally unique within the instance,
    // *not* per task, since a thread of one task may be
    // targeted (e.g. by `thread.resume-later`) by code
    // running in a different task of the same instance.
    // Assigned post-construction by `Task#addThread()`, which
    // is the only code allowed to insert into the instance's
    // thread table.
    #id = null;
    #componentIdx;
    #task;
    #state;
    #startFn = null;
    storage = [0, 0];
    constructor(opts) {
      if (opts?.componentIdx === void 0) {
        throw new TypeError("missing component id during thread creation");
      }
      this.#componentIdx = opts.componentIdx;
      if (!opts?.task) {
        throw new TypeError("missing task during thread creation");
      }
      this.#task = opts.task;
      if (opts.startFn) {
        this.#startFn = opts.startFn;
        this.#state = AsyncThread.State.NOT_STARTED;
      } else {
        this.#state = AsyncThread.State.RUNNING;
      }
    }
    id() {
      return this.#id;
    }
    setId(id2) {
      if (this.#id !== null) {
        throw new Error("thread id can only be assigned once");
      }
      this.#id = id2;
    }
    componentIdx() {
      return this.#componentIdx;
    }
    task() {
      return this.#task;
    }
    taskID() {
      return this.#task.id();
    }
    state() {
      return this.#state;
    }
    // Delegate task-scoped bookkeeping that doesn't yet have a
    // thread-specific notion (cancellation, progress waiters,
    // the subtask this task is answering) to the owning task.
    isCancelled() {
      return this.#task.isCancelled();
    }
    isRejected() {
      return this.#task.isRejected();
    }
    notifyProgress() {
      return this.#task.notifyProgress();
    }
    entryFnName() {
      return this.#task.entryFnName();
    }
    getParentSubtask() {
      return this.#task.getParentSubtask();
    }
    async suspend(opts) {
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      const task = this.#task;
      task.endFirstSlice();
      task.settleCompletion();
      const { cancellable, readyFn, releaseLock = false } = opts;
      if (task.deliverPendingCancel({ cancellable })) {
        return false;
      }
      const reacquireLock = releaseLock && task.needsExclusiveLock() && cstate.exclusivelyLockedBy(task.id());
      if (reacquireLock) {
        cstate.exclusiveRelease(task.id());
      }
      try {
        const keepGoing = await cstate.suspendThread({
          ...opts,
          thread: this,
          readyFn: () => cancellable && task.cancellationPending() || readyFn()
        });
        cstate.throwIfInterrupted();
        if (keepGoing && task.deliverPendingCancel({ cancellable })) {
          return false;
        }
        return keepGoing;
      } finally {
        if (reacquireLock && !cstate.exclusivelyLockedBy(task.id())) {
          await cstate.acquireExclusiveLock(task.id());
        }
      }
    }
    // Begins running a NOT_STARTED (explicitly spawned) thread's
    // start function. Runs detached -- the caller (`thread.resume-later`)
    // does not wait for the thread to finish or even reach its first
    // suspension point.
    start() {
      if (this.#state !== AsyncThread.State.NOT_STARTED) {
        throw new Error(`cannot start thread [${this.#id}] in state [${this.#state}]`);
      }
      this.#state = AsyncThread.State.RUNNING;
      const startFn = this.#startFn;
      this.#startFn = null;
      _withGlobalCurrentThreadMetaAsync({
        threadID: this.#id,
        taskID: this.#task.id(),
        componentIdx: this.#componentIdx,
        fn: () => {
          getOrCreateAsyncState(this.#componentIdx).throwIfInterrupted();
          return startFn();
        }
      }).then(() => {
        this.#state = AsyncThread.State.COMPLETED;
        this.#task.removeThread(this);
      }).catch((err) => {
        err = _recordTrap(this.#componentIdx, err);
        this.#state = AsyncThread.State.COMPLETED;
        _debugLog("[AsyncThread#start()] spawned thread errored", {
          threadID: this.#id,
          taskID: this.#task.id(),
          componentIdx: this.#componentIdx,
          err
        });
        this.#task.setErrored(err);
        this.#task.reject(err);
        this.#task.removeThread(this);
      });
    }
  }
  function createNewCurrentImplicitThread(args) {
    _debugLog("[createNewCurrentImplicitThread()] args", args);
    const {
      componentIdx: componentIdx2,
      isAsync,
      isManualAsync,
      preserveFutureResult,
      entryFnName,
      parentSubtaskID,
      callbackFnName,
      getCallbackFn,
      getParamsFn,
      stringEncoding,
      errHandling,
      getCalleeParamsFn,
      resultPtr,
      callingWasmExport
    } = args;
    if (componentIdx2 === void 0 || componentIdx2 === null) {
      throw new Error("missing/invalid component instance index while starting task");
    }
    let taskMetas = ASYNC_TASKS_BY_COMPONENT_IDX.get(componentIdx2);
    const callbackFn = getCallbackFn ? getCallbackFn() : null;
    const newTask = new AsyncTask({
      componentIdx: componentIdx2,
      isAsync,
      isManualAsync,
      preserveFutureResult,
      entryFnName,
      callbackFn,
      callbackFnName,
      stringEncoding,
      getCalleeParamsFn,
      resultPtr,
      errHandling,
      callingWasmExport
    });
    const newTaskID = newTask.id();
    const newTaskMeta = { id: newTaskID, componentIdx: componentIdx2, task: newTask };
    const newThread = newTask.addThread(new AsyncThread({
      componentIdx: componentIdx2,
      task: newTask
    }));
    const newThreadID = newThread.id();
    ASYNC_CURRENT_TASK_IDS.push(newTaskID);
    ASYNC_CURRENT_COMPONENT_IDXS.push(componentIdx2);
    if (!taskMetas) {
      taskMetas = [newTaskMeta];
      ASYNC_TASKS_BY_COMPONENT_IDX.set(componentIdx2, [newTaskMeta]);
    } else {
      taskMetas.push(newTaskMeta);
    }
    return { task: newTask, thread: newThread, taskID: newTaskID, threadID: newThreadID };
  }
  const ASYNC_BLOCKED_CODE = 4294967295;
  function _checkMayLeave(componentIdx2) {
    if (INSTANCE_FLAGS.get(componentIdx2)?.value !== 1) {
      throw new WebAssemblyRuntimeError("cannot leave component instance");
    }
  }
  function _lowerImport(args) {
    const params = [...arguments].slice(1);
    _debugLog("[_lowerImport()] args", { args, params });
    const {
      functionIdx,
      componentIdx: componentIdx2,
      isAsync,
      isManualAsync,
      paramLiftFns,
      resultLowerFns,
      hasResultPointer,
      funcTypeIsAsync,
      metadata,
      memoryIdx,
      getMemoryFn,
      getReallocFn,
      stringEncoding,
      importFn
    } = args;
    _checkMayLeave(componentIdx2);
    const { taskID, threadID } = _getGlobalCurrentThreadMeta(componentIdx2);
    const taskMeta = getCurrentTask(componentIdx2, taskID);
    if (!taskMeta) {
      throw new Error("invalid/missing async task meta");
    }
    const task = taskMeta.task;
    if (!task) {
      throw new Error("invalid/missing async task");
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!task.mayBlock() && funcTypeIsAsync && !isAsync) {
      throw new Error("non async exports cannot synchronously call async functions");
    }
    const memory = getMemoryFn();
    const resultPtr = hasResultPointer ? params[params.length - 1] >>> 0 : void 0;
    const subtask = task.createSubtask({
      componentIdx: componentIdx2,
      parentTask: task,
      fnName: importFn.fnName,
      isAsync,
      isManualAsync,
      callMetadata: {
        memoryIdx,
        memory,
        realloc: getReallocFn?.(),
        getReallocFn,
        resultPtr,
        lowers: resultLowerFns,
        funcTypeIsAsync,
        stringEncoding
      }
    });
    task.setReturnMemoryIdx(memoryIdx);
    task.setReturnMemory(getMemoryFn());
    subtask.onStart();
    if (!isManualAsync && !isAsync && !funcTypeIsAsync) {
      const res = importFn(...params);
      if (!funcTypeIsAsync && !subtask.isReturned()) {
        throw new Error("post-execution subtasks must either be async or returned");
      }
      return subtask.getResult();
    }
    if (!isManualAsync && !isAsync && funcTypeIsAsync) {
      const { promise: promise2, resolve: resolve2, reject: reject2 } = promiseWithResolvers();
      queueMicrotask(async () => {
        try {
          await _withGlobalCurrentThreadMetaAsync({
            taskID: task.id(),
            threadID,
            componentIdx: task.componentIdx(),
            fn: () => importFn(...params)
          });
          if (!subtask.isResolved()) {
            await task.suspendUntil({ readyFn: () => subtask.isResolved() });
          }
          resolve2(subtask.getResult());
        } catch (err) {
          reject2(err);
        }
      });
      return promise2;
    }
    subtask.setOnProgressFn(() => {
      subtask.setPendingEvent(() => {
        if (subtask.isResolved()) {
          subtask.deliverResolve();
        }
        const event = {
          code: ASYNC_EVENT_CODE.SUBTASK,
          payload0: subtask.waitableRep(),
          payload1: subtask.getStateNumber()
        };
        return event;
      });
    });
    const requiresManualAsyncResult = !isAsync && !funcTypeIsAsync && isManualAsync;
    let manualAsyncResult;
    if (requiresManualAsyncResult) {
      manualAsyncResult = promiseWithResolvers();
    }
    const finishAsyncLower = () => {
      const subtaskState = subtask.getStateNumber();
      if (subtaskState < 0 || subtaskState >= 2 ** 4) {
        throw new Error("invalid subtask state, out of valid range");
      }
      let res;
      if (subtask.isReturned()) {
        if (subtask.hasPendingEvent()) {
          subtask.getPendingEvent();
        }
        if (!subtask.resolveDelivered()) {
          subtask.deliverResolve();
        }
        if (subtask.waitableRep() !== null) {
          const removed = cstate.handles.remove(subtask.waitableRep());
          if (removed !== subtask) {
            throw new Error("subtask handle cleanup removed unexpected entry");
          }
        }
        subtask.drop();
        res = subtaskState;
      } else {
        res = Number(subtask.ensureHandle()) << 4 | subtaskState;
      }
      _debugLog("[_lowerImport()] async-lowered import return", {
        fnName: importFn.fnName,
        componentIdx: componentIdx2,
        subtaskID: subtask.id(),
        waitableRep: subtask.waitableRep(),
        subtaskState,
        eagerReturn: subtask.isReturned(),
        packedResult: res
      });
      return res;
    };
    if (isAsync) {
      try {
        if (!subtask.cancellationRequested() && task.taskState() !== AsyncTask.State.CANCEL_PENDING) {
          const pending = _withGlobalCurrentThreadMeta({
            taskID: task.id(),
            threadID,
            componentIdx: task.componentIdx(),
            fn: () => importFn(...params)
          });
          Promise.resolve(pending).catch((err) => {
            task.setErrored(err);
            task.reject(err);
          });
        }
        return finishAsyncLower();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        throw err;
      }
    }
    queueMicrotask(async () => {
      try {
        if (subtask.cancellationRequested() || task.taskState() === AsyncTask.State.CANCEL_PENDING) {
          return;
        }
        _debugLog("[_lowerImport()] calling lowered import", { importFn, params });
        await _withGlobalCurrentThreadMetaAsync({
          taskID: task.id(),
          threadID,
          componentIdx: task.componentIdx(),
          fn: () => importFn(...params)
        });
        if (requiresManualAsyncResult) {
          manualAsyncResult.resolve(subtask.getResult());
        }
      } catch (err) {
        _debugLog("[_lowerImport()] import fn error:", err);
        if (requiresManualAsyncResult) {
          manualAsyncResult.reject(err);
          return;
        }
        task.setErrored(err);
        task.reject(err);
      }
    });
    if (requiresManualAsyncResult) {
      return manualAsyncResult.promise;
    }
    return new Promise((resolve2, reject2) => {
      setTimeout(() => {
        try {
          resolve2(finishAsyncLower());
        } catch (err) {
          reject2(err);
        }
      }, 0);
    });
  }
  function _setGlobalCurrentThreadMeta(args) {
    if (!args) {
      throw new TypeError("args missing");
    }
    if (args.taskID === void 0) {
      throw new TypeError("missing task ID");
    }
    if (args.componentIdx === void 0) {
      throw new TypeError("missing component idx");
    }
    if (args.threadID === void 0) {
      throw new TypeError("missing thread ID");
    }
    const { taskID, threadID, componentIdx: componentIdx2 } = args;
    return CURRENT_TASK_META.current = CURRENT_TASK_META[componentIdx2] = { threadID, taskID, componentIdx: componentIdx2 };
  }
  async function _clearCurrentTask(args) {
    _debugLog("[_clearCurrentTask()] args", args);
    if (!args) {
      throw new TypeError("args missing");
    }
    if (args.taskID === void 0) {
      throw new TypeError("missing task ID");
    }
    if (args.threadID === void 0) {
      throw new TypeError("missing thread ID");
    }
    if (args.componentIdx === void 0) {
      throw new TypeError("missing component idx");
    }
    const { taskID, threadID, componentIdx: componentIdx2 } = args;
    const meta = CURRENT_TASK_META[componentIdx2];
    if (!meta) {
      throw new Error(`missing current thread meta for component idx [${componentIdx2}]`);
    }
    if (meta.threadID !== threadID) {
      throw new Error(`thread ID [${meta.threadID}] != requested ID [${threadID}]`);
    }
    if (meta.taskID !== taskID) {
      throw new Error(`task ID [${meta.taskID}] != requested ID [${taskID}]`);
    }
    if (meta.componentIdx !== componentIdx2) {
      throw new Error(`component idx [${meta.componentIdx}] != requested idx [${componentIdx2}]`);
    }
    CURRENT_TASK_META[componentIdx2] = null;
    if (CURRENT_TASK_META.current?.threadID === threadID && CURRENT_TASK_META.current?.taskID === taskID) {
      CURRENT_TASK_META.current = null;
    }
  }
  function _lowerImportBackwardsCompat(args) {
    const params = [...arguments].slice(1);
    _debugLog("[_lowerImportBackwardsCompat()] args", { args, params });
    const {
      functionIdx,
      componentIdx: componentIdx2,
      isAsync,
      isManualAsync,
      paramLiftFns,
      resultLowerFns,
      hasResultPointer,
      funcTypeIsAsync,
      metadata,
      memoryIdx,
      getMemoryFn,
      getReallocFn,
      importFn,
      stringEncoding
    } = args;
    _checkMayLeave(componentIdx2);
    const meta = _getGlobalCurrentThreadMeta(componentIdx2);
    let taskMeta = meta && getCurrentTask(componentIdx2, meta.taskID);
    let createdTask;
    if (!taskMeta) {
      if (funcTypeIsAsync || isAsync && !isManualAsync) {
        throw new Error("p3 async wasm exports cannot use backwards compat auto-task init");
      }
      const { task: newTask, taskID: newTaskID, threadID: newThreadID } = createNewCurrentImplicitThread({
        componentIdx: componentIdx2,
        isAsync,
        isManualAsync,
        callingWasmExport: false
      });
      createdTask = newTask;
      createdTask.registerOnResolveHandler(() => {
        _clearCurrentTask({
          taskID: task.id(),
          threadID: newThreadID,
          componentIdx: task.componentIdx()
        });
      });
      _setGlobalCurrentThreadMeta({
        componentIdx: componentIdx2,
        taskID: newTaskID,
        threadID: newThreadID
      });
      taskMeta = getCurrentTask(componentIdx2, newTaskID);
    }
    if (!taskMeta) {
      throw new Error("invalid/missing async task meta");
    }
    const task = taskMeta.task;
    if (!task) {
      throw new Error("invalid/missing async task");
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!task.mayBlock() && funcTypeIsAsync && !isAsync) {
      throw new Error("non async exports cannot synchronously call async functions");
    }
    const memory = getMemoryFn();
    const resultPtr = hasResultPointer ? params[params.length - 1] >>> 0 : void 0;
    const subtask = task.createSubtask({
      componentIdx: componentIdx2,
      parentTask: task,
      fnName: importFn.fnName,
      isAsync,
      isManualAsync,
      callMetadata: {
        memoryIdx,
        memory,
        realloc: getReallocFn?.(),
        getReallocFn,
        resultPtr,
        lowers: resultLowerFns,
        funcTypeIsAsync,
        stringEncoding
      }
    });
    task.setReturnMemoryIdx(memoryIdx);
    task.setReturnMemory(getMemoryFn());
    subtask.onStart();
    if (!isManualAsync && !isAsync && !funcTypeIsAsync) {
      if (createdTask) {
        createdTask.enterSync();
      }
      const res = importFn(...params);
      if (!funcTypeIsAsync && !subtask.isReturned()) {
        throw new Error("post-execution subtasks must either be async or returned");
      }
      const syncRes = subtask.getResult();
      if (createdTask) {
        createdTask.resolve([syncRes]);
      }
      return syncRes;
    }
    if (!isManualAsync && !isAsync && funcTypeIsAsync) {
      const { promise: promise2, resolve: resolve2, reject: reject2 } = promiseWithResolvers();
      queueMicrotask(async () => {
        try {
          await importFn(...params);
          if (!subtask.isResolved()) {
            await task.suspendUntil({ readyFn: () => subtask.isResolved() });
          }
          resolve2(subtask.getResult());
        } catch (err) {
          reject2(err);
        }
      });
      return promise2;
    }
    const subtaskState = subtask.getStateNumber();
    if (subtaskState < 0 || subtaskState >= 2 ** 4) {
      throw new Error("invalid subtask state, out of valid range");
    }
    subtask.setOnProgressFn(() => {
      subtask.setPendingEvent(() => {
        if (subtask.isResolved()) {
          subtask.deliverResolve();
        }
        const event = {
          code: ASYNC_EVENT_CODE.SUBTASK,
          payload0: subtask.waitableRep(),
          payload1: subtask.getStateNumber()
        };
        return event;
      });
    });
    if (!isAsync && !funcTypeIsAsync && isManualAsync) {
      _debugLog("[_lowerImportBackwardsCompat()] calling lowered import", { importFn, params });
      if (createdTask) {
        createdTask.enterSync();
      }
      try {
        const res = importFn(...params);
        const isPromise = res !== null && (typeof res === "object" || typeof res === "function") && typeof res.then === "function";
        if (createdTask) {
          createdTask.resolve([isPromise ? void 0 : res]);
        }
        if (!isPromise) {
          return subtask.getResult();
        }
        return Promise.resolve(res).then(() => subtask.getResult());
      } catch (err) {
        if (createdTask) {
          createdTask.reject(err);
        }
        throw err;
      } finally {
        if (createdTask) {
          createdTask.exit();
        }
      }
    }
    queueMicrotask(async () => {
      try {
        _debugLog("[_lowerImportBackwardsCompat()] calling lowered import", { importFn, params });
        if (createdTask) {
          await createdTask.enter();
        }
        const asyncRes = await importFn(...params);
        if (createdTask) {
          createdTask.resolve([asyncRes]);
        }
      } catch (err) {
        _debugLog("[_lowerImportBackwardsCompat()] import fn error:", err);
        task.setErrored(err);
        task.reject(err);
      }
    });
    _debugLog("[_lowerImportBackwardsCompat()] async-lowered import return", {
      fnName: importFn.fnName,
      componentIdx: componentIdx2,
      subtaskID: subtask.id(),
      waitableRep: subtask.waitableRep(),
      subtaskState,
      packedResult: Number(subtask.waitableRep()) << 4 | subtaskState
    });
    return Number(subtask.ensureHandle()) << 4 | subtaskState;
  }
  const CURRENT_TASK_MAY_BLOCK = typeof WebAssembly2 !== "undefined" ? new WebAssembly2.Global({ value: "i32", mutable: true }, 0) : false;
  class WaitableSet {
    #componentIdx;
    #waitables = [];
    #pendingEvent = null;
    #waiting = 0;
    target;
    constructor(componentIdx2) {
      if (componentIdx2 === void 0) {
        throw new TypeError("missing/invalid component idx");
      }
      this.#componentIdx = componentIdx2;
      this.target = `component [${this.#componentIdx}] waitable set`;
    }
    componentIdx() {
      return this.#componentIdx;
    }
    numWaitables() {
      return this.#waitables.length;
    }
    numWaiting() {
      return this.#waiting;
    }
    incrementNumWaiting(n) {
      this.#waiting += n ?? 1;
    }
    decrementNumWaiting(n) {
      this.#waiting -= n ?? 1;
    }
    targets() {
      return this.#waitables.map((w) => w.target);
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    shuffleWaitables() {
      this.#waitables = this.#waitables.map((value) => ({ value, sort: Math.random() })).sort((a, b) => a.sort - b.sort).map(({ value }) => value);
    }
    removeWaitable(waitable) {
      const existing = this.#waitables.find((w) => w === waitable);
      if (!existing) {
        return void 0;
      }
      this.#waitables = this.#waitables.filter((w) => w !== waitable);
      return waitable;
    }
    addWaitable(waitable) {
      this.removeWaitable(waitable);
      this.#waitables.push(waitable);
    }
    hasPendingEvent() {
      _debugLog("[WaitableSet#hasPendingEvent()] args", {
        componentIdx: this.#componentIdx,
        waitableSet: this,
        waitableSetTargets: this.targets()
      });
      const waitable = this.#waitables.find((w) => w.hasPendingEvent());
      return waitable !== void 0;
    }
    getPendingEvent() {
      _debugLog("[WaitableSet#getPendingEvent()] args", {
        componentIdx: this.#componentIdx,
        waitableSet: this
      });
      for (const waitable of this.#waitables) {
        if (!waitable.hasPendingEvent()) {
          continue;
        }
        const event = waitable.getPendingEvent();
        _debugLog("[WaitableSet#getPendingEvent()] found pending event", {
          waitable,
          event
        });
        return event;
      }
      throw new Error("no waitables had a pending event");
    }
    tryWait(opts) {
      _debugLog("[WaitableSet#tryWait()] args", { opts });
      const { readyFn, task, cancellable } = opts;
      const isReady = () => {
        const hasPendingEvent = this.hasPendingEvent();
        const ready = readyFn();
        return ready && hasPendingEvent;
      };
      const finishWait = (keepGoing) => {
        const event = keepGoing ? this.getPendingEvent() : {
          code: ASYNC_EVENT_CODE.TASK_CANCELLED,
          payload0: 0,
          payload1: 0
        };
        return event;
      };
      if (task.deliverPendingCancel({ cancellable })) {
        return finishWait(false);
      }
      if (isReady()) {
        return finishWait(true);
      }
      return null;
    }
    waitUntil(opts) {
      _debugLog("[WaitableSet#waitUntil()] args", { opts });
      const event = this.tryWait(opts);
      if (event !== null) {
        return event;
      }
      const { readyFn, task, cancellable } = opts;
      const isReady = () => readyFn() && this.hasPendingEvent();
      this.incrementNumWaiting();
      return task.suspendUntil({ readyFn: isReady, cancellable }).then(
        (keepGoing) => {
          if (!keepGoing && task.isErrored()) {
            this.decrementNumWaiting();
            throw task.isErrored();
          }
          const readyEvent = keepGoing ? this.getPendingEvent() : {
            code: ASYNC_EVENT_CODE.TASK_CANCELLED,
            payload0: 0,
            payload1: 0
          };
          this.decrementNumWaiting();
          return readyEvent;
        },
        (err) => {
          this.decrementNumWaiting();
          throw err;
        }
      );
    }
    waitUntilCallback(opts, onEvent) {
      _debugLog("[WaitableSet#waitUntilCallback()] args", { opts });
      const event = this.tryWait(opts);
      if (event !== null) {
        onEvent(event);
        return;
      }
      const { readyFn, task, cancellable } = opts;
      this.incrementNumWaiting();
      task.suspendUntilCallback({
        readyFn: () => readyFn() && this.hasPendingEvent(),
        cancellable
      }, (keepGoing) => {
        const resumedEvent = keepGoing ? this.getPendingEvent() : {
          code: ASYNC_EVENT_CODE.TASK_CANCELLED,
          payload0: 0,
          payload1: 0
        };
        this.decrementNumWaiting();
        onEvent(resumedEvent);
      });
    }
  }
  function waitableSetNew(componentIdx2) {
    _debugLog("[waitableSetNew()] args", { componentIdx: componentIdx2 });
    const state = getOrCreateAsyncState(componentIdx2);
    if (!state) {
      throw new Error(`missing async state for component idx [${componentIdx2}]`);
    }
    const wset = new WaitableSet(componentIdx2);
    const rep2 = state.handles.insert(wset);
    if (typeof rep2 !== "number") {
      throw new Error(`invalid/missing waitable set rep [${rep2}]`);
    }
    _debugLog("[waitableSetNew()] created waitable set", { componentIdx: componentIdx2, rep: rep2 });
    return rep2;
  }
  function _storeEventInComponentMemory(args) {
    _debugLog("[_storeEventInComponentMemory()] args", args);
    const { memory, ptr, event } = args;
    if (!memory) {
      throw new Error("unexpectedly missing memory");
    }
    if (ptr === void 0 || ptr === null) {
      throw new Error("unexpectedly missing pointer");
    }
    if (!event) {
      throw new Error("event object missing");
    }
    if (event.code === void 0) {
      throw new Error("invalid event object, missing code");
    }
    if (event.payload0 === void 0) {
      throw new Error("invalid event object, missing payload0");
    }
    if (event.payload1 === void 0) {
      throw new Error("invalid event object, missing payload1");
    }
    const dv2 = new DataView(memory.buffer);
    dv2.setUint32(ptr >>> 0, event.payload0, true);
    dv2.setUint32((ptr >>> 0) + 4, event.payload1, true);
    return event.code;
  }
  function waitableSetWait(ctx, waitableSetRep, resultPtr, syncOnly = false) {
    _debugLog("[waitableSetWait()] args", { ctx, waitableSetRep, resultPtr });
    const {
      componentIdx: componentIdx2,
      isAsync,
      memoryIdx,
      getMemoryFn
    } = ctx;
    const taskMeta = getCurrentTask(componentIdx2);
    if (!taskMeta) {
      throw Error("invalid/missing async task meta");
    }
    const task = taskMeta.task;
    if (!task) {
      throw Error("invalid/missing async task");
    }
    if (task.componentIdx() !== componentIdx2) {
      throw Error(`task component [${task.componentIdx}] !== executing component [${componentIdx2}]`);
    }
    const memory = getMemoryFn();
    const cstate = getOrCreateAsyncState(componentIdx2);
    const wset = cstate.handles.get(waitableSetRep);
    if (!(wset instanceof WaitableSet)) {
      throw new WebAssemblyRuntimeError(`non-waitable set returned from component state handles @ [${waitableSetRep}]`);
    }
    const storeEvent = (event2) => _storeEventInComponentMemory({
      memory,
      ptr: resultPtr,
      event: event2,
      componentIdx: componentIdx2,
      task,
      memoryIdx
    });
    const waitOpts = { readyFn: () => true, task, cancellable: false };
    const event = syncOnly ? wset.tryWait(waitOpts) : wset.waitUntil(waitOpts);
    if (event === null) {
      return -1;
    }
    if (event && typeof event.then === "function") {
      return event.then(storeEvent);
    }
    return storeEvent(event);
  }
  function waitableSetPoll(ctx, waitableSetRep, resultPtr) {
    const { componentIdx: componentIdx2, memoryIdx, getMemoryFn, isAsync } = ctx;
    _debugLog("[waitableSetPoll()] args", {
      componentIdx: componentIdx2,
      memoryIdx,
      waitableSetRep,
      resultPtr
    });
    const taskMeta = getCurrentTask(componentIdx2);
    if (!taskMeta) {
      throw Error("invalid/missing current task meta");
    }
    if (taskMeta.componentIdx !== componentIdx2) {
      throw Error("task component idx [" + task.componentIdx + "] != component instance ID [" + componentIdx2 + "]");
    }
    const task = taskMeta.task;
    if (!task) {
      throw Error("invalid/missing async task in task meta");
    }
    if (task.componentIdx() !== componentIdx2) {
      throw Error(`task component idx [${task.componentIdx()}] does not match generated [${componentIdx2}]`);
    }
    const cstate = getOrCreateAsyncState(task.componentIdx());
    const wset = waitableSetRep === 0 ? void 0 : cstate.handles.get(waitableSetRep);
    if (!(wset instanceof WaitableSet)) {
      throw new WebAssemblyRuntimeError(`unknown handle index ${waitableSetRep}`);
    }
    let event;
    if (!wset.hasPendingEvent()) {
      _debugLog("[waitableSetPoll()] no pending event", {
        componentIdx: componentIdx2,
        waitableSetRep
      });
      event = { code: ASYNC_EVENT_CODE.NONE, payload0: 0, payload1: 0 };
    } else {
      _debugLog("[waitableSetPoll()] retrieving waiting pending event", {
        componentIdx: componentIdx2,
        waitableSetRep
      });
      event = wset.getPendingEvent();
    }
    const eventCode = _storeEventInComponentMemory({
      event,
      ptr: resultPtr,
      memory: getMemoryFn(),
      componentIdx: componentIdx2,
      task,
      memoryIdx
    });
    return eventCode;
  }
  function _removeWaitableSet(args) {
    _debugLog("[_removeWaitableSet()] args", args);
    const { state, waitableSetRep } = args;
    if (!state) {
      throw new TypeError("missing component state");
    }
    const ws = state.handles.get(waitableSetRep);
    if (!(ws instanceof WaitableSet)) {
      throw new WebAssemblyRuntimeError("cannot remove waitable set: no set present with rep [" + waitableSetRep + "]");
    }
    if (ws.hasPendingEvent()) {
      throw new WebAssemblyRuntimeError("waitable set cannot be removed with pending items remaining");
    }
    if (ws.numWaitables() > 0) {
      throw new WebAssemblyRuntimeError("waitable set still contains waitables");
    }
    if (ws.numWaiting() > 0) {
      throw new WebAssemblyRuntimeError("cannot drop waitable set with waiters");
    }
    state.handles.remove(waitableSetRep);
  }
  function waitableSetDrop(componentIdx2, waitableSetRep) {
    _debugLog("[waitableSetDrop()] args", { componentIdx: componentIdx2, waitableSetRep });
    const task = getCurrentTask(componentIdx2);
    if (!task) {
      throw new Error("invalid/missing async task");
    }
    if (task.componentIdx !== componentIdx2) {
      throw Error("task component idx [" + task.componentIdx + "] != component instance ID [" + componentIdx2 + "]");
    }
    const state = getOrCreateAsyncState(componentIdx2);
    if (!state.mayLeave) {
      throw new Error("component instance is not marked as may leave, cannot be cancelled");
    }
    _removeWaitableSet({ state, waitableSetRep });
  }
  function waitableJoin(componentIdx2, waitableRep, waitableSetRep) {
    _debugLog("[waitableJoin()] args", {
      componentIdx: componentIdx2,
      waitableSetRep,
      isRemoval: waitableSetRep === 0,
      waitableRep
    });
    const state = getOrCreateAsyncState(componentIdx2);
    if (!state) {
      throw new Error(`invalid/missing async state for component instance [${componentIdx2}]`);
    }
    if (!state.mayLeave) {
      throw new WebAssemblyRuntimeError("component instance is not marked as may leave, cannot join waitable");
    }
    const waitableObj = state.handles.get(waitableRep);
    if (!waitableObj) {
      throw new WebAssemblyRuntimeError(`missing waitable obj (rep [${waitableRep}]), component idx [${componentIdx2}])`);
    }
    const waitable = waitableObj.getWaitable ? waitableObj.getWaitable() : waitableObj;
    if (!(waitable instanceof Waitable)) {
      throw new WebAssemblyRuntimeError("handle does not name a waitable");
    }
    const waitableSet = waitableSetRep === 0 ? null : state.handles.get(waitableSetRep);
    if (waitableSetRep !== 0 && !(waitableSet instanceof WaitableSet)) {
      throw new WebAssemblyRuntimeError(`missing waitable set [${waitableSetRep}] in component idx [${componentIdx2}]`);
    }
    waitable.join(waitableSet);
  }
  function _liftFlatU8(ctx) {
    _debugLog("[_liftFlatU8()] args", { ctx });
    let val;
    if (ctx.useDirectParams) {
      if (ctx.params.length === 0) {
        throw new Error("expected at least a single i32 argument");
      }
      val = ctx.params[0];
      ctx.params = ctx.params.slice(1);
      return [val, ctx];
    }
    if (ctx.storageLen !== void 0 && ctx.storageLen < 1) {
      throw new Error(`insufficient storage ([${ctx.storageLen}] bytes) for lift (u8 requires 1 byte)`);
    }
    val = new DataView(ctx.memory.buffer).getUint8(ctx.storagePtr, true);
    ctx.storagePtr += 1;
    if (ctx.storageLen !== void 0) {
      ctx.storageLen -= 1;
    }
    return [val, ctx];
  }
  function _liftFlatU16(ctx) {
    _debugLog("[_liftFlatU16()] args", { ctx });
    let val;
    if (ctx.useDirectParams) {
      if (ctx.params.length === 0) {
        throw new Error("expected at least a single i32 argument");
      }
      val = ctx.params[0];
      ctx.params = ctx.params.slice(1);
      return [val, ctx];
    }
    if (ctx.storageLen !== void 0 && ctx.storageLen < 2) {
      throw new Error(`insufficient storage ([${ctx.storageLen}] bytes) for lift (u16 requires 2 bytes)`);
    }
    val = new DataView(ctx.memory.buffer).getUint16(ctx.storagePtr, true);
    ctx.storagePtr += 2;
    if (ctx.storageLen !== void 0) {
      ctx.storageLen -= 2;
    }
    const rem = ctx.storagePtr % 2;
    if (rem !== 0) {
      ctx.storagePtr += 2 - rem;
    }
    return [val, ctx];
  }
  function _liftFlatU32(ctx) {
    _debugLog("[_liftFlatU32()] args", { ctx });
    let val;
    if (ctx.useDirectParams) {
      if (ctx.params.length === 0) {
        throw new Error("expected at least a single i34 argument");
      }
      val = ctx.params[0] >>> 0;
      ctx.params = ctx.params.slice(1);
      return [val, ctx];
    }
    if (ctx.storageLen !== void 0 && ctx.storageLen < 4) {
      throw new Error(`insufficient storage ([${ctx.storageLen}] bytes) for lift (u32 requires 4 bytes)`);
    }
    val = new DataView(ctx.memory.buffer).getUint32(ctx.storagePtr, true);
    ctx.storagePtr += 4;
    if (ctx.storageLen !== void 0) {
      ctx.storageLen -= 4;
    }
    return [val, ctx];
  }
  function _liftFlatU64(ctx) {
    _debugLog("[_liftFlatU64()] args", { ctx });
    let val;
    if (ctx.useDirectParams) {
      if (ctx.params.length === 0) {
        throw new Error("expected at least one single i64 argument");
      }
      if (typeof ctx.params[0] !== "bigint") {
        throw new Error("expected bigint");
      }
      val = BigInt.asUintN(64, ctx.params[0]);
      ctx.params = ctx.params.slice(1);
      return [val, ctx];
    }
    if (ctx.storageLen !== void 0 && ctx.storageLen < 8) {
      throw new Error(`insufficient storage ([${ctx.storageLen}] bytes) for lift (u64 requires 8 bytes)`);
    }
    val = new DataView(ctx.memory.buffer).getBigUint64(ctx.storagePtr, true);
    ctx.storagePtr += 8;
    if (ctx.storageLen !== void 0) {
      ctx.storageLen -= 8;
    }
    return [val, ctx];
  }
  const _liftFlatVariantScratch = new DataView(new ArrayBuffer(8));
  function _liftFlatVariant(meta) {
    const {
      caseMetas,
      variantSize32,
      variantAlign32,
      variantPayloadOffset32,
      variantFlatCount,
      variantPayloadFlatTypes,
      isEnum
    } = meta;
    return function _liftFlatVariantInner(ctx) {
      _debugLog("[_liftFlatVariant()] args", { ctx });
      const origUseParams = ctx.useDirectParams;
      let caseIdx;
      let liftRes;
      const originalPtr = ctx.storagePtr;
      const numCases = caseMetas.length;
      if (caseMetas.length < 256) {
        liftRes = _liftFlatU8(ctx);
      } else if (numCases >= 256 && numCases < 65536) {
        liftRes = _liftFlatU16(ctx);
      } else if (numCases >= 65536 && numCases < 4294967296) {
        liftRes = _liftFlatU32(ctx);
      } else {
        throw new Error(`unsupported number of variant cases [${numCases}]`);
      }
      caseIdx = liftRes[0];
      ctx = liftRes[1];
      const [
        tag,
        liftFn,
        caseSize32,
        caseAlign32,
        caseFlatCount,
        caseFlatTypes
      ] = caseMetas[caseIdx];
      if (variantPayloadOffset32 === void 0) {
        throw new Error("unexpectedly missing payload offset");
      }
      if (originalPtr !== void 0) {
        ctx.storagePtr = originalPtr + variantPayloadOffset32;
      }
      let val;
      if (liftFn === null) {
        val = { tag };
        if (originalPtr !== void 0) {
          ctx.storagePtr = originalPtr + variantSize32;
        }
      } else {
        if (ctx.useDirectParams) {
          if (!variantPayloadFlatTypes || !caseFlatTypes) {
            throw new Error("missing variant flat type metadata during direct-param lift");
          }
          const scratch = _liftFlatVariantScratch;
          for (let i = 0; i < caseFlatTypes.length; i++) {
            const have = variantPayloadFlatTypes[i];
            const want = caseFlatTypes[i];
            if (have === want) {
              continue;
            }
            const val2 = ctx.params[i];
            if (have === "i64" && want === "i32") {
              ctx.params[i] = Number(BigInt.asIntN(32, val2));
            } else if (have === "i64" && want === "f32") {
              scratch.setInt32(0, Number(BigInt.asIntN(32, val2)), true);
              ctx.params[i] = scratch.getFloat32(0, true);
            } else if (have === "i64" && want === "f64") {
              scratch.setBigInt64(0, val2, true);
              ctx.params[i] = scratch.getFloat64(0, true);
            } else if (have === "i32" && want === "f32") {
              scratch.setInt32(0, val2, true);
              ctx.params[i] = scratch.getFloat32(0, true);
            } else {
              throw new Error(`invalid variant payload coercion [${have}] -> [${want}]`);
            }
          }
        }
        const [newVal, newCtx] = liftFn(ctx);
        val = { tag, val: newVal };
        ctx = newCtx;
      }
      if (origUseParams) {
        if (variantFlatCount === void 0 || variantFlatCount === null) {
          _debugLog("[_liftFlatVariant()] variant with unknown flat count", { ctx, meta });
          throw new Error("cannot lift variant with unknown flat count");
        }
        if (caseFlatCount === void 0 || caseFlatCount === null) {
          _debugLog("[_liftFlatVariant()] case with unknown flat count", { ctx, meta, case: meta.caseMetas[caseIdx] });
          throw new Error("cannot lift case with unknown flat count");
        }
        const remainingPayloadParams = variantFlatCount - caseFlatCount - (isEnum ? 0 : 1);
        if (remainingPayloadParams < 0) {
          throw new Error(`invalid variant flat count metadata`);
        }
        if (ctx.params.length < remainingPayloadParams) {
          throw new Error(`expected at least [${remainingPayloadParams}] remaining variant payload params, but got [${ctx.params.length}]`);
        }
        ctx.params = ctx.params.slice(remainingPayloadParams);
      }
      if (ctx.storagePtr !== void 0) {
        const rem = ctx.storagePtr % variantAlign32;
        if (rem !== 0) {
          ctx.storagePtr += variantAlign32 - rem;
        }
      }
      return [val, ctx];
    };
  }
  function _liftFlatEnum(meta) {
    meta.isEnum = true;
    const f = _liftFlatVariant(meta);
    return function _liftFlatEnumInner(ctx) {
      _debugLog("[_liftFlatEnum()] args", { ctx });
      const res = f(ctx);
      res[0] = res[0].tag;
      return res;
    };
  }
  function _liftFlatResult(meta) {
    const f = _liftFlatVariant(meta);
    return function _liftFlatResultInner(ctx) {
      _debugLog("[_liftFlatResult()] args", { ctx });
      const res = f(ctx);
      if (!("val" in res[0])) {
        res[0].val = void 0;
      }
      return res;
    };
  }
  const STREAM_TABLES = {};
  class StreamEnd {
    static CopyResult = {
      COMPLETED: 0,
      DROPPED: 1,
      CANCELLED: 2
    };
    static CopyState = {
      IDLE: 1,
      SYNC_COPYING: 2,
      ASYNC_COPYING: 3,
      CANCELLING_COPY: 4,
      DONE: 5
    };
    #waitable = null;
    #tableIdx = null;
    // stream table that contains the stream end
    #idx = null;
    // stream end index in the table
    #componentIdx = null;
    #copyState = StreamEnd.CopyState.IDLE;
    #dropped = false;
    #isPeerDroppedFn;
    #notifyPeerDroppedFn;
    target;
    constructor(args) {
      const { tableIdx: tableIdx2, componentIdx: componentIdx2 } = args;
      if (tableIdx2 === void 0 || typeof tableIdx2 !== "number") {
        throw new TypeError(`missing table idx [${tableIdx2}]`);
      }
      if (tableIdx2 < 0 || tableIdx2 > 2147483647) {
        throw new TypeError(`invalid  tableIdx [${tableIdx2}]`);
      }
      if (!args.waitable) {
        throw new Error("missing/invalid waitable");
      }
      this.#tableIdx = args.tableIdx;
      this.#waitable = args.waitable;
      if (args.isPeerDroppedFn !== void 0 && typeof args.isPeerDroppedFn !== "function") {
        throw new TypeError("isPeerDroppedFn must be a function");
      }
      if (args.notifyPeerDroppedFn !== void 0 && typeof args.notifyPeerDroppedFn !== "function") {
        throw new TypeError("notifyPeerDroppedFn must be a function");
      }
      this.#isPeerDroppedFn = args.isPeerDroppedFn ?? (() => false);
      this.#notifyPeerDroppedFn = args.notifyPeerDroppedFn ?? (() => {
      });
      this.target = args.target;
    }
    tableIdx() {
      return this.#tableIdx;
    }
    idx() {
      return this.#idx;
    }
    setIdx(idx) {
      this.#idx = idx;
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    getWaitable() {
      return this.#waitable;
    }
    setWaitable(w) {
      this.#waitable = w;
    }
    setCopyState(state) {
      this.#copyState = state;
    }
    getCopyState() {
      return this.#copyState;
    }
    isCopying() {
      switch (this.#copyState) {
        case StreamEnd.CopyState.IDLE:
        case StreamEnd.CopyState.DONE:
          return false;
          break;
        case StreamEnd.CopyState.SYNC_COPYING:
        case StreamEnd.CopyState.ASYNC_COPYING:
        case StreamEnd.CopyState.CANCELLING_COPY:
          return true;
          break;
        default:
          throw new Error("invalid/unknown copying state");
      }
    }
    setPendingEvent(fn) {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      _debugLog("[StreamEnd#setPendingEvent()]", {
        waitable: this.#waitable,
        waitableinSet: this.#waitable.isInSet(),
        componentIdx: this.#waitable.componentIdx()
      });
      this.#waitable.setPendingEvent(fn);
    }
    hasPendingEvent() {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      return this.#waitable.hasPendingEvent();
    }
    isInSet() {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      return this.#waitable.isInSet();
    }
    getPendingEvent() {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      _debugLog("[StreamEnd#getPendingEvent()]", {
        waitable: this.#waitable,
        waitableinSet: this.#waitable.isInSet(),
        componentIdx: this.#waitable.componentIdx()
      });
      const event = this.#waitable.getPendingEvent();
      return event;
    }
    isDropped() {
      return this.#dropped;
    }
    isPeerDropped() {
      return this.#isPeerDroppedFn();
    }
    notifyDropped() {
      if (this.isDropped() || this.isDoneState() || this.hasPendingEvent()) {
        return;
      }
      const eventCode = this.isReadable() ? ASYNC_EVENT_CODE.STREAM_READ : ASYNC_EVENT_CODE.STREAM_WRITE;
      this.setPendingEvent(() => {
        this.setCopyState(StreamEnd.CopyState.DONE);
        return {
          code: eventCode,
          payload0: this.waitableIdx(),
          payload1: StreamEnd.CopyResult.DROPPED
        };
      });
    }
    drop(opts = {}) {
      _debugLog("[StreamEnd#drop()]", {
        waitable: this.#waitable,
        waitableinSet: this.#waitable.isInSet(),
        componentIdx: this.#waitable.componentIdx()
      });
      if (this.isDropped()) {
        _debugLog("[StreamEnd#drop()] already dropped", {
          waitable: this.#waitable,
          waitableinSet: this.#waitable.isInSet(),
          componentIdx: this.#waitable.componentIdx()
        });
        return;
      }
      this.#dropped = true;
      this.#notifyPeerDroppedFn();
      if (this.#waitable) {
        const w = this.#waitable;
        if (opts.allowPendingEvent) {
          w.join(null);
        } else {
          w.drop();
        }
      }
    }
  }
  function getStreamEnd(args) {
    _debugLog("[getStreamEnd()] args", args);
    const { tableIdx: tableIdx2, streamEndHandle, streamEndWaitableIdx } = args;
    if (tableIdx2 === void 0) {
      throw new Error("missing table idx while getting stream end");
    }
    const { table, componentIdx: componentIdx2 } = STREAM_TABLES[tableIdx2];
    const cstate = getOrCreateAsyncState(componentIdx2);
    let streamEnd;
    if (streamEndWaitableIdx !== void 0) {
      streamEnd = cstate.handles.get(streamEndWaitableIdx);
    } else if (streamEndHandle !== void 0) {
      if (!table) {
        throw new Error(`missing/invalid table [${tableIdx2}] while getting stream end`);
      }
      streamEnd = table.get(streamEndHandle);
    } else {
      throw new TypeError("must specify either waitable idx or handle to retrieve stream");
    }
    if (!(streamEnd instanceof StreamEnd)) {
      throw new WebAssemblyRuntimeError(`missing stream end (tableIdx [${tableIdx2}], handle [${streamEndHandle}], waitableIdx [${streamEndWaitableIdx}])`);
    }
    if (streamEnd.streamTableIdx() !== tableIdx2) {
      throw new WebAssemblyRuntimeError(`stream end table idx [${streamEnd.streamTableIdx()}] does not match [${tableIdx2}]`);
    }
    return streamEnd;
  }
  const symbolRscRep = /* @__PURE__ */ Symbol.for("cabiRep");
  const symbolAsyncIterator = Symbol.asyncIterator;
  class Stream {
    #globalRep = null;
    #isReadable;
    #isWritable;
    #writeFn;
    #readFn;
    #dropFn;
    constructor(args) {
      _debugLog("[Stream#constructor()] args", args);
      if (args.globalRep === void 0) {
        throw new TypeError("missing host stream rep");
      }
      this[symbolRscRep] = args.globalRep;
      if (args.isReadable === void 0) {
        throw new TypeError("missing readable setting");
      }
      this.#isReadable = args.isReadable;
      if (args.isWritable === void 0) {
        throw new TypeError("missing writable setting");
      }
      this.#isWritable = args.isWritable;
      if (this.#isWritable && args.writeFn === void 0) {
        throw new TypeError("missing write fn");
      }
      this.#writeFn = args.writeFn;
      if (this.#isReadable && args.readFn === void 0) {
        throw new TypeError("missing read fn");
      }
      this.#readFn = args.readFn;
      this.#dropFn = args.dropFn;
    }
    [symbolAsyncIterator]() {
      return this;
    }
    async return() {
      this[symbolDispose3]();
      return { done: true };
    }
    async next() {
      _debugLog("[Stream#next()]");
      return this.read();
    }
    async read(opts) {
      _debugLog("[Stream#read()]", { opts });
      if (!this.#isReadable) {
        throw new Error("stream is not marked as readable and cannot be read from");
      }
      const readOpts = this.#readOpts(opts);
      return this.#readFn(readOpts);
    }
    #readOpts(opts) {
      const count2 = opts === void 0 ? 1 : typeof opts === "number" ? opts : opts && typeof opts === "object" ? opts.count ?? 1 : void 0;
      const rejectLength = opts && typeof opts === "object" ? opts.rejectLength : void 0;
      if (!Number.isInteger(count2) || count2 < (rejectLength !== void 0 ? 0 : 1)) {
        throw new TypeError(`invalid stream read count [${count2}]`);
      }
      if (rejectLength !== void 0 && (!Number.isInteger(rejectLength) || rejectLength < 0)) {
        throw new TypeError(`invalid stream read reject length [${rejectLength}]`);
      }
      const dropAfterCopy = opts && typeof opts === "object" ? opts.dropAfterCopy === true : false;
      return { count: count2, rejectLength, dropAfterCopy };
    }
    async write() {
      _debugLog("[Stream#write()]");
      if (!this.#isWritable) {
        throw new Error("stream is not marked as writable and cannot be written to");
      }
      const objects = [...arguments];
      if (!objects.length !== 1) {
        throw new Error("only single object writes are currently supported");
      }
      const obj = objects[0];
      this.#writeFn(obj);
    }
    [symbolDispose3]() {
      this.#dropFn?.();
    }
  }
  function _liftFlatStream(meta) {
    const {
      streamTableIdx,
      componentIdx: componentIdx2
    } = meta;
    return function _liftFlatStreamInner(ctx) {
      _debugLog("[_liftFlatStream()] args", { ctx });
      const streamMeta = STREAM_TABLES[streamTableIdx];
      if (streamMeta.componentIdx !== componentIdx2) {
        throw new Error("unexpectedly mismatched component idx");
      }
      const { table } = streamMeta;
      if (componentIdx2 === void 0 || !table) {
        throw new Error(`invalid global stream table state for table [${tableIdx}]`);
      }
      let streamEndWaitableIdx;
      if (ctx.useDirectParams) {
        streamEndWaitableIdx = ctx.params[0];
        ctx.params = ctx.params.slice(1);
      } else {
        const [waitableIdx, newCtx] = _liftFlatU32(ctx);
        ctx = newCtx;
        streamEndWaitableIdx = waitableIdx;
      }
      if (!streamEndWaitableIdx) {
        throw new WebAssemblyRuntimeError("missing stream idx");
      }
      const cstate = getOrCreateAsyncState(componentIdx2);
      if (!cstate) {
        throw new Error(`missing async state for component [${componentIdx2}]`);
      }
      const streamEnd = getStreamEnd({ tableIdx: streamTableIdx, streamEndWaitableIdx });
      if (!streamEnd) {
        throw new Error(`missing stream end [${streamEndWaitableIdx}] (table [${streamTableIdx}]) in component [${componentIdx2}] during lift`);
      }
      if (ctx.isBorrowed) {
        throw new Error("cannot lift flat stream of borrowed type");
      }
      if (streamEnd.isWritable()) {
        throw new WebAssemblyRuntimeError("only readable streams can be lifted");
      }
      if (streamEnd.isDoneState()) {
        throw new WebAssemblyRuntimeError("cannot lift stream after being notified that the writable end dropped");
      }
      if (!streamEnd.isIdleState()) {
        throw new WebAssemblyRuntimeError("streams must be in idle state");
      }
      if (streamEnd.isInSet()) {
        throw new WebAssemblyRuntimeError("cannot lift stream while it's in a waitable set");
      }
      const stream = new Stream({
        globalRep: streamEnd.globalStreamMapRep(),
        isReadable: streamEnd.isReadable(),
        isWritable: streamEnd.isWritable(),
        writeFn: (v) => {
          return streamEnd.write(v);
        },
        readFn: (opts) => {
          return streamEnd.read(opts);
        },
        // A host can dispose an in-flight read after its event has
        // been published but before its polling continuation consumes
        // it. Detach the endpoint without discarding that completion.
        dropFn: () => {
          return streamEnd.drop({ allowPendingEvent: true });
        }
      });
      return [stream, ctx];
    };
  }
  function _lowerFlatU8(ctx) {
    _debugLog("[_lowerFlatU8()] args", ctx);
    if (ctx.vals.length !== 1) {
      throw new Error(`unexpected number [${ctx.vals.length}] of vals (expected 1)`);
    }
    if (!ctx.memory) {
      throw new Error("missing memory for lower");
    }
    new DataView(ctx.memory.buffer).setUint8(ctx.storagePtr, ctx.vals[0]);
    ctx.storagePtr += 1;
  }
  function _lowerFlatU16(ctx) {
    _debugLog("[_lowerFlatU16()] args", { ctx });
    if (!ctx.memory) {
      throw new Error("missing memory for lower");
    }
    if (ctx.vals.length !== 1) {
      throw new Error(`unexpected number [${ctx.vals.length}] of vals (expected 1)`);
    }
    const rem = ctx.storagePtr % 2;
    if (rem !== 0) {
      ctx.storagePtr += 2 - rem;
    }
    new DataView(ctx.memory.buffer).setUint16(ctx.storagePtr, ctx.vals[0], true);
    ctx.storagePtr += 2;
  }
  function _lowerFlatU32(ctx) {
    _debugLog("[_lowerFlatU32()] args", { ctx });
    if (ctx.vals.length !== 1) {
      throw new Error(`expected single value to lower, got [${ctx.vals.length}]`);
    }
    const rem = ctx.storagePtr % 4;
    if (rem !== 0) {
      ctx.storagePtr += 4 - rem;
    }
    new DataView(ctx.memory.buffer).setUint32(ctx.storagePtr, ctx.vals[0], true);
    ctx.storagePtr += 4;
  }
  function _lowerFlatS64(ctx) {
    _debugLog("[_lowerFlatS64()] args", { ctx });
    if (ctx.vals.length !== 1) {
      throw new Error("unexpected number of vals");
    }
    const rem = ctx.storagePtr % 8;
    if (rem !== 0) {
      ctx.storagePtr += 8 - rem;
    }
    new DataView(ctx.memory.buffer).setBigInt64(ctx.storagePtr, ctx.vals[0], true);
    ctx.storagePtr += 8;
  }
  function _lowerFlatU64(ctx) {
    _debugLog("[_lowerFlatU64()] args", { ctx });
    if (ctx.vals.length !== 1) {
      throw new Error("unexpected number of vals");
    }
    const rem = ctx.storagePtr % 8;
    if (rem !== 0) {
      ctx.storagePtr += 8 - rem;
    }
    new DataView(ctx.memory.buffer).setBigUint64(ctx.storagePtr, ctx.vals[0], true);
    ctx.storagePtr += 8;
  }
  function _lowerFlatStringUTF8(ctx) {
    _debugLog("[_lowerFlatStringUTF8()] args", ctx);
    if (!ctx.realloc) {
      throw new Error("missing realloc during flat string lower");
    }
    const { ptr, len } = _utf8AllocateAndEncode(ctx.vals[0], ctx.realloc, ctx.memory);
    const view = new DataView(ctx.memory.buffer);
    view.setUint32(ctx.storagePtr, ptr, true);
    view.setUint32(ctx.storagePtr + 4, len, true);
    ctx.storagePtr += 8;
  }
  function _lowerFlatStringUTF16(ctx) {
    _debugLog("[_lowerFlatStringUTF16()] args", { ctx });
    if (!ctx.realloc) {
      throw new Error("missing realloc during flat string lower");
    }
    const { ptr, len } = _utf16AllocateAndEncode(ctx.vals[0], ctx.realloc, ctx.memory);
    const view = new DataView(ctx.memory.buffer);
    view.setUint32(ctx.storagePtr, ptr, true);
    view.setUint32(ctx.storagePtr + 4, len, true);
    ctx.storagePtr += 8;
  }
  function _lowerFlatStringAny(ctx) {
    switch (ctx.stringEncoding) {
      case "utf8":
        return _lowerFlatStringUTF8(ctx);
      case "utf16":
        return _lowerFlatStringUTF16(ctx);
      case "compact-utf16": {
        if (!ctx.realloc) {
          throw new Error("missing realloc during flat string lower");
        }
        const { ptr, len } = _compactUtf16AllocateAndEncode(ctx.vals[0], ctx.realloc, ctx.memory);
        const view = new DataView(ctx.memory.buffer);
        view.setUint32(ctx.storagePtr, ptr, true);
        view.setUint32(ctx.storagePtr + 4, len, true);
        ctx.storagePtr += 8;
        return;
      }
      default:
        throw new Error(`missing/unrecognized/unsupported string encoding [${ctx.stringEncoding}]`);
    }
  }
  function _lowerFlatRecord(meta) {
    const { fieldMetas, size32: recordSize32, align32: recordAlign32 } = meta;
    return function _lowerFlatRecordInner(ctx) {
      _debugLog("[_lowerFlatRecord()] args", { ctx });
      const originalPtr = ctx.storagePtr;
      const r = ctx.vals[0];
      for (const [tag, lowerFn, size32, align32] of fieldMetas) {
        const rem2 = ctx.storagePtr % align32;
        if (rem2 !== 0) {
          ctx.storagePtr += align32 - rem2;
        }
        const fieldPtr = ctx.storagePtr;
        ctx.vals = [r[tag]];
        lowerFn(ctx);
        ctx.storagePtr = Math.max(ctx.storagePtr, fieldPtr + size32);
      }
      ctx.storagePtr = Math.max(ctx.storagePtr, originalPtr + recordSize32);
      const rem = ctx.storagePtr % recordAlign32;
      if (rem !== 0) {
        ctx.storagePtr += recordAlign32 - rem;
      }
    };
  }
  function _lowerFlatVariant(meta) {
    const { variantSize32, variantAlign32, variantPayloadOffset32, caseMetas } = meta;
    let caseLookup = {};
    for (const [idx, meta2] of caseMetas.entries()) {
      let tag = meta2[0];
      caseLookup[tag] = { discriminant: idx, meta: meta2 };
    }
    return function _lowerFlatVariantInner(ctx) {
      _debugLog("[_lowerFlatVariant()] args", { ctx });
      const { tag, val } = ctx.vals[0];
      const variantCase = caseLookup[tag];
      if (!variantCase) {
        throw new Error(`missing tag [${tag}] (valid tags: ${Object.keys(caseLookup)})`);
      }
      const [_tag, lowerFn, caseSize32, caseAlign32, caseFlatCount] = variantCase.meta;
      const originalPtr = ctx.storagePtr;
      ctx.vals = [variantCase.discriminant];
      let discLowerRes;
      if (caseMetas.length < 256) {
        discLowerRes = _lowerFlatU8(ctx);
      } else if (caseMetas.length >= 256 && caseMetas.length < 65536) {
        discLowerRes = _lowerFlatU16(ctx);
      } else if (caseMetas.length >= 65536 && caseMetas.length < 4294967296) {
        discLowerRes = _lowerFlatU32(ctx);
      } else {
        throw new Error(`unsupported number of cases [${caseMetas.length}]`);
      }
      const payloadOffsetPtr = originalPtr + variantPayloadOffset32;
      ctx.storagePtr = payloadOffsetPtr;
      ctx.vals = [val];
      if (lowerFn) {
        lowerFn(ctx);
      }
      ctx.storagePtr = Math.max(ctx.storagePtr, originalPtr + variantSize32);
      const rem = ctx.storagePtr % variantAlign32;
      if (rem !== 0) {
        ctx.storagePtr += variantAlign32 - rem;
      }
    };
  }
  function _lowerFlatList(meta) {
    const {
      elemLowerFn,
      knownLen,
      size32,
      align32,
      elemSize32,
      elemAlign32
    } = meta;
    if (!elemLowerFn) {
      throw new TypeError("missing/invalid element lower fn for list");
    }
    return function _lowerFlatListInner(ctx) {
      _debugLog("[_lowerFlatList()] args", { ctx });
      if (ctx.useDirectParams) {
        if (ctx.params.length < 2) {
          throw new Error("insufficient params left to lower list");
        }
        const storagePtr = ctx.params[0] >>> 0;
        const elemCount = ctx.params[1];
        ctx.params = ctx.params.slice(2);
        const list = ctx.vals[0];
        if (!list) {
          throw new Error("missing direct param value");
        }
        const lowerCtx = {
          storagePtr,
          memory: ctx.memory,
          stringEncoding: ctx.stringEncoding
        };
        for (let idx = 0; idx < list.length; idx++) {
          const elemPtr = storagePtr + idx * elemSize32;
          lowerCtx.storagePtr = elemPtr;
          lowerCtx.vals = list.slice(idx, idx + 1);
          elemLowerFn(lowerCtx);
          lowerCtx.storagePtr = Math.max(lowerCtx.storagePtr, elemPtr + elemSize32);
        }
        ctx.storagePtr = lowerCtx.storagePtr;
        return;
      }
      const elems = ctx.vals[0];
      if (knownLen === void 0) {
        if (!ctx.realloc) {
          throw new Error("missing realloc during flat string lower");
        }
        const dataPtr = ctx.realloc(0, 0, elemAlign32, elemSize32 * elems.length);
        ctx.vals[0] = dataPtr;
        _lowerFlatU32(ctx);
        ctx.vals[0] = elems.length;
        _lowerFlatU32(ctx);
        const origPtr = ctx.storagePtr;
        ctx.storagePtr = dataPtr;
        for (const [idx, elem] of elems.entries()) {
          const elemPtr = dataPtr + idx * elemSize32;
          ctx.storagePtr = elemPtr;
          ctx.vals = [elem];
          elemLowerFn(ctx);
          ctx.storagePtr = Math.max(ctx.storagePtr, elemPtr + elemSize32);
        }
        ctx.storagePtr = origPtr;
      } else {
        if (elems.length !== knownLen) {
          throw new TypeError(`invalid list input of length [${elems.length}], must be length [${knownLen}]`);
        }
        const originalPtr = ctx.storagePtr;
        for (const [idx, elem] of elems.entries()) {
          const elemPtr = originalPtr + idx * elemSize32;
          ctx.storagePtr = elemPtr;
          ctx.vals = [elem];
          elemLowerFn(ctx);
          ctx.storagePtr = Math.max(ctx.storagePtr, elemPtr + elemSize32);
        }
      }
      const totalSizeBytes = elems.length * size32;
      if (ctx.storageLen !== void 0 && totalSizeBytes > ctx.storageLen) {
        throw new Error("not enough storage remaining for list flat lower");
      }
    };
  }
  function _lowerFlatTuple(meta) {
    const { elemLowerMetas, size32: tupleSize32, align32: tupleAlign32 } = meta;
    return function _lowerFlatTupleInner(ctx) {
      _debugLog("[_lowerFlatTuple()] args", { ctx });
      const originalPtr = ctx.storagePtr;
      const tuple = ctx.vals[0];
      for (const [idx, [lowerFn, size32, align32]] of elemLowerMetas.entries()) {
        const rem2 = ctx.storagePtr % align32;
        if (rem2 !== 0) {
          ctx.storagePtr += align32 - rem2;
        }
        const elemPtr = ctx.storagePtr;
        ctx.vals = [tuple[idx]];
        lowerFn(ctx);
        ctx.storagePtr = Math.max(ctx.storagePtr, elemPtr + size32);
      }
      ctx.storagePtr = Math.max(ctx.storagePtr, originalPtr + tupleSize32);
      const rem = ctx.storagePtr % tupleAlign32;
      if (rem !== 0) {
        ctx.storagePtr += tupleAlign32 - rem;
      }
    };
  }
  function _lowerFlatEnum(meta) {
    const f = _lowerFlatVariant(meta);
    return function _lowerFlatEnumInner(ctx) {
      _debugLog("[_lowerFlatEnum()] args", { ctx });
      const v = ctx.vals[0];
      const isNotEnumObject = typeof v !== "object" || Object.keys(v).length !== 2 || !("tag" in v);
      if (isNotEnumObject) {
        ctx.vals[0] = { tag: v };
      }
      f(ctx);
    };
  }
  function _lowerFlatOption(meta) {
    const { payloadMaybeNull } = meta;
    const f = _lowerFlatVariant(meta);
    return function _lowerFlatOptionInner(ctx) {
      _debugLog("[_lowerFlatOption()] args", { ctx });
      const v = ctx.vals[0];
      if (v === null || v === void 0) {
        ctx.vals[0] = { tag: "none" };
      } else if (payloadMaybeNull) {
        const isNotOptionObject = typeof v !== "object" || Object.keys(v).length !== 2 || !("tag" in v) || !(v.tag === "some" || v.tag === "none") || !("val" in v);
        if (isNotOptionObject) {
          ctx.vals[0] = { tag: "some", val: v };
        }
      } else {
        ctx.vals[0] = { tag: "some", val: v };
      }
      f(ctx);
    };
  }
  function _lowerFlatResult(meta) {
    const f = _lowerFlatVariant(meta);
    return function _lowerFlatResultInner(ctx) {
      _debugLog("[_lowerFlatResult()] args", { ctx });
      const v = ctx.vals[0];
      const isNotResultObject = typeof v !== "object" || Object.keys(v).length !== 2 || !("tag" in v) || !("ok" === v.tag || "err" === v.tag) || !("val" in v);
      if (isNotResultObject) {
        ctx.vals[0] = { tag: "ok", val: v };
      }
      f(ctx);
    };
  }
  function _lowerFlatOwn(meta) {
    const { lowerFn, componentIdx: componentIdx2, tableIdx: tableIdx2 } = meta;
    return function _lowerFlatOwnInner(ctx) {
      _debugLog("[_lowerFlatOwn()] args", { ctx });
      const { createFn } = ctx;
      if (ctx.componentIdx !== componentIdx2) {
        throw new Error(`component index mismatch (expected [${componentIdx2}], lift called from [${ctx.componentIdx}])`);
      }
      const obj = ctx.vals[0];
      if (obj === void 0 || obj === null) {
        throw new Error("missing resource");
      }
      const handle = ctx.lowerResource ? ctx.lowerResource(obj, tableIdx2) : lowerFn(obj);
      ctx.vals[0] = handle;
      _lowerFlatU32(ctx);
    };
  }
  const FUTURES = new RepTable({ target: "global future map" });
  const NESTED_FUTURE_SYMBOL = /* @__PURE__ */ Symbol.for("nested-future");
  const FUTURE_TABLES = {};
  class FutureEnd {
    static CopyResult = {
      COMPLETED: 0,
      DROPPED: 1,
      CANCELLED: 2
    };
    static CopyState = {
      IDLE: 1,
      SYNC_COPYING: 2,
      ASYNC_COPYING: 3,
      CANCELLING_COPY: 4,
      DONE: 5
    };
    #pendingBufferMeta;
    #waitable;
    #copyState = FutureEnd.CopyState.IDLE;
    #dropped = false;
    #isPeerDroppedFn;
    #notifyPeerDroppedFn;
    constructor(args) {
      _debugLog("[FutureEnd#constructor()] args", args);
      if (!args.pendingBufferMeta) {
        throw new Error("missing pending buffer");
      }
      this.#pendingBufferMeta = args.pendingBufferMeta;
      if (!args.waitable) {
        throw new Error("missing pending buffer");
      }
      this.#waitable = args.waitable;
      if (args.isPeerDroppedFn !== void 0 && typeof args.isPeerDroppedFn !== "function") {
        throw new TypeError("isPeerDroppedFn must be a function");
      }
      this.#isPeerDroppedFn = args.isPeerDroppedFn ?? (() => false);
      if (args.notifyPeerDroppedFn !== void 0 && typeof args.notifyPeerDroppedFn !== "function") {
        throw new TypeError("notifyPeerDroppedFn must be a function");
      }
      this.#notifyPeerDroppedFn = args.notifyPeerDroppedFn ?? (() => {
      });
    }
    getWaitable() {
      return this.#waitable;
    }
    setWaitable(w) {
      this.#waitable = w;
    }
    setCopyState(state) {
      this.#copyState = state;
    }
    getCopyState() {
      return this.#copyState;
    }
    isDoneState() {
      return this.getCopyState() === FutureEnd.CopyState.DONE;
    }
    isCancelledState() {
      return this.getCopyState() === FutureEnd.CopyState.CANCELLED;
    }
    isIdleState() {
      return this.getCopyState() === FutureEnd.CopyState.IDLE;
    }
    isCopying() {
      switch (this.#copyState) {
        case FutureEnd.CopyState.IDLE:
        case FutureEnd.CopyState.DONE:
          return false;
          break;
        case FutureEnd.CopyState.SYNC_COPYING:
        case FutureEnd.CopyState.ASYNC_COPYING:
        case FutureEnd.CopyState.CANCELLING_COPY:
          return true;
          break;
        default:
          throw new Error("invalid/unknown copying state");
      }
    }
    setPendingBufferMeta(args) {
      const { componentIdx: componentIdx2, buffer, isWrite, onCopyDoneFn } = args;
      this.#pendingBufferMeta.componentIdx = componentIdx2;
      this.#pendingBufferMeta.buffer = buffer;
      this.#pendingBufferMeta.isWrite = isWrite;
      this.#pendingBufferMeta.onCopyDoneFn = onCopyDoneFn;
    }
    resetPendingBufferMeta() {
      this.setPendingBufferMeta({ componentIdx: null, buffer: null, isWrite: null, onCopyDoneFn: null });
    }
    getPendingBufferMeta() {
      return this.#pendingBufferMeta;
    }
    resetAndNotifyPending(result) {
      const f = this.#pendingBufferMeta.onCopyDoneFn;
      this.resetPendingBufferMeta();
      if (f) {
        f(result);
      }
    }
    setPendingEvent(fn) {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      _debugLog("[FutureEnd#setPendingEvent()]", {
        waitable: this.#waitable,
        waitableinSet: this.#waitable.isInSet(),
        componentIdx: this.#waitable.componentIdx()
      });
      this.#waitable.setPendingEvent(fn);
    }
    hasPendingEvent() {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      return this.#waitable.hasPendingEvent();
    }
    isInSet() {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      return this.#waitable.isInSet();
    }
    getPendingEvent() {
      if (!this.#waitable) {
        throw new Error("missing/invalid waitable");
      }
      _debugLog("[FutureEnd#getPendingEvent()]", {
        waitable: this.#waitable,
        waitableinSet: this.#waitable.isInSet(),
        componentIdx: this.#waitable.componentIdx()
      });
      const event = this.#waitable.getPendingEvent();
      return event;
    }
    isDropped() {
      return this.#dropped;
    }
    isPeerDropped() {
      return this.#isPeerDroppedFn();
    }
    notifyDropped() {
      if (this.isDropped() || this.isDoneState() || this.hasPendingEvent()) {
        return;
      }
      const eventCode = this.isReadable() ? ASYNC_EVENT_CODE.FUTURE_READ : ASYNC_EVENT_CODE.FUTURE_WRITE;
      this.setPendingEvent(() => {
        this.setCopyState(FutureEnd.CopyState.DONE);
        return {
          code: eventCode,
          payload0: this.waitableIdx(),
          payload1: FutureEnd.CopyResult.DROPPED
        };
      });
    }
    drop() {
      if (this.isDropped()) {
        throw new Error("future already dropped");
      }
      if (this.#pendingBufferMeta.buffer) {
        if (!this.#pendingBufferMeta.isWrite) {
          throw new Error("non-writable pending buffer during drop (reader blocked)");
        }
        this.resetAndNotifyPending(FutureEnd.CopyResult.DROPPED);
      }
      this.#dropped = true;
      this.#notifyPeerDroppedFn();
      this.#waitable.drop();
    }
  }
  const HANDLE_TABLES = [];
  class ManagedBuffer {
    static MAX_LENGTH = 2 ** 28 - 1;
    #componentIdx;
    #memory;
    #elemMeta = null;
    #start;
    #ptr;
    capacity;
    processed = 0;
    #hostOnlyData;
    // initial data (only filled out for host-owned)
    target;
    static validateGuestBuffer(memory, start, count2, elemMeta) {
      if (!memory || elemMeta.isNone) {
        return;
      }
      if (start % elemMeta.align32 !== 0) {
        throw new WebAssemblyRuntimeError("buffer pointer not aligned");
      }
      if (start + count2 * elemMeta.size32 > memory.buffer.byteLength) {
        throw new WebAssemblyRuntimeError("buffer pointer out of bounds of memory");
      }
    }
    constructor(args) {
      if (args.capacity > ManagedBuffer.MAX_LENGTH) {
        throw new Error(`buffer size [${args.capacity}] greater than max length`);
      }
      if (args.componentIdx === void 0) {
        throw new TypeError("missing/invalid component idx");
      }
      if (args.capacity === void 0) {
        throw new TypeError("missing/invalid capacity");
      }
      if (!args.elemMeta || typeof args.elemMeta.align32 !== "number") {
        throw new TypeError("missing/invalid element metadata");
      }
      if (!args.memory && args.start === void 0 && args.data === void 0) {
        throw new TypeError("either memory and start ptr or data must be provided for managed buffers");
      }
      if (args.memory && args.start == void 0) {
        throw new TypeError("missing/invalid start ptr, depsite memory being present");
      }
      ManagedBuffer.validateGuestBuffer(args.memory, args.start, args.capacity, args.elemMeta);
      this.#componentIdx = args.componentIdx;
      this.#memory = args.memory;
      this.#start = args.start;
      this.#ptr = this.#start;
      this.capacity = args.capacity;
      this.#elemMeta = args.elemMeta;
      if (args.data !== void 0 && !Array.isArray(args.data)) {
        throw new TypeError("host-only data must be an array");
      }
      this.#hostOnlyData = args.data;
      this.target = args.target;
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    remaining() {
      return this.capacity - this.processed;
    }
    componentIdx() {
      return this.#componentIdx;
    }
    getElemMeta() {
      return this.#elemMeta;
    }
    isHostOwned() {
      return !this.#memory;
    }
    read(count2, opts = {}) {
      _debugLog("[ManagedBuffer#read()] args", { count: count2 });
      if (count2 === void 0 || count2 <= 0) {
        throw new TypeError(`missing/invalid count [${count2}]`);
      }
      const cap = this.capacity;
      if (count2 > cap) {
        throw new Error(`cannot read [${count2}] elements from buffer with capacity [${cap}]`);
      }
      let values = [];
      if (this.#elemMeta.isNone) {
        values = [...new Array(count2)].map(() => null);
      } else {
        if (this.isHostOwned()) {
          values = this.#hostOnlyData.slice(0, count2);
          this.#hostOnlyData = this.#hostOnlyData.slice(count2);
        } else if (this.#elemMeta.payloadTypeName === "U8") {
          values = Array.from(new Uint8Array(this.#memory.buffer, this.#ptr, count2));
          this.#ptr += count2;
        } else {
          let currentCount = count2;
          let startPtr = this.#ptr;
          if (this.#elemMeta.stringEncoding === void 0) {
            throw new Error("string encoding unknown during read");
          }
          let liftCtx = {
            storagePtr: startPtr,
            memory: this.#memory,
            componentIdx: this.#componentIdx,
            stringEncoding: this.#elemMeta.stringEncoding,
            liftResource: opts.transferResources ? (handle, tableIdx2) => {
              const { rep: rep2 } = rscTableRemove(HANDLE_TABLES[tableIdx2], handle);
              return { rep: rep2 };
            } : void 0
          };
          if (currentCount < 0) {
            throw new Error("unexpectedly invalid count");
          }
          while (currentCount > 0) {
            const [value, _ctx] = this.#elemMeta.liftFn(liftCtx);
            values.push(value);
            currentCount -= 1;
          }
          this.#ptr = liftCtx.storagePtr;
        }
      }
      this.processed += count2;
      return values;
    }
    write(values, opts = {}) {
      _debugLog("[ManagedBuffer#write()] args", { values });
      if (!Array.isArray(values)) {
        throw new TypeError("values input to write() must be an array");
      }
      let rc = this.remaining();
      if (values.length > rc) {
        throw new Error(`cannot write [${values.length}] elements to managed buffer with remaining capacity [${rc}]`);
      }
      if (this.#elemMeta.isNone) {
        if (!values.every((v) => v === null)) {
          throw new Error("non-null values in write() to unit managed buffer");
        }
      } else {
        if (this.isHostOwned()) {
          this.#hostOnlyData = this.#hostOnlyData.concat(values);
        } else if (this.#elemMeta.payloadTypeName === "U8") {
          new Uint8Array(this.#memory.buffer, this.#ptr, values.length).set(values);
          this.#ptr += values.length;
        } else {
          let startPtr = this.#ptr;
          if (this.#elemMeta.stringEncoding === void 0) {
            throw new Error("string encoding unknown during write");
          }
          const lowerCtx = {
            memory: this.#memory,
            storagePtr: startPtr,
            componentIdx: this.#componentIdx,
            stringEncoding: this.#elemMeta.stringEncoding,
            realloc: this.#elemMeta.getReallocFn?.(),
            getReallocFn: this.#elemMeta.getReallocFn,
            lowerResource: opts.transferResources ? (resource, tableIdx2) => {
              let table = HANDLE_TABLES[tableIdx2];
              if (!table) {
                table = [T_FLAG, 0];
                table._createdReps = /* @__PURE__ */ new Set();
                HANDLE_TABLES[tableIdx2] = table;
              }
              return rscTableCreateOwn(table, resource.rep);
            } : void 0
          };
          for (const v of values) {
            lowerCtx.vals = [v];
            this.#elemMeta.lowerFn(lowerCtx);
          }
          this.#ptr = lowerCtx.storagePtr;
        }
      }
      this.processed += values.length;
    }
  }
  class BufferManager {
    #buffers = /* @__PURE__ */ new Map();
    #bufferIDs = /* @__PURE__ */ new Map();
    // NOTE: componentIdx === -1 indicates the host
    getNextBufferID(componentIdx2) {
      const current = this.#bufferIDs.get(componentIdx2);
      if (current === void 0) {
        this.#bufferIDs.set(componentIdx2, 1n);
        return 1n;
      }
      const next = current + 1n;
      this.#bufferIDs.set(componentIdx2, next);
      return next;
    }
    getBuffer(componentIdx2, bufferID) {
      _debugLog("[BufferManager#getBuffer()] args", { componentIdx: componentIdx2, bufferID });
      return this.#buffers.get(componentIdx2)?.get(bufferID);
    }
    createBuffer(args) {
      _debugLog("[BufferManager#createBuffer()] args", args);
      if (!args || typeof args !== "object") {
        throw new TypeError("missing/invalid argument object");
      }
      if (args.start === void 0 && args.data === void 0) {
        throw new TypeError("either a starting pointer or initial values must be provided");
      }
      if (args.start !== void 0 && args.componentIdx === void 0) {
        throw new TypeError("missing/invalid component idx");
      }
      if (args.count === void 0) {
        throw new TypeError("missing/invalid obj count");
      }
      if (!args.elemMeta) {
        throw new TypeError("missing/invalid element metadata for use with managed buffer");
      }
      const { componentIdx: componentIdx2, data, start, count: count2 } = args;
      if (!this.#buffers.has(componentIdx2)) {
        this.#buffers.set(componentIdx2, /* @__PURE__ */ new Map());
      }
      const instanceBuffers = this.#buffers.get(componentIdx2);
      const nextBufID = this.getNextBufferID(componentIdx2);
      const buffer = new ManagedBuffer({
        componentIdx: componentIdx2,
        memory: args.memory,
        start: args.start,
        capacity: args.count,
        elemMeta: args.elemMeta,
        data: args.data,
        target: args.target,
        stringEncoding: args.stringEncoding
      });
      if (instanceBuffers.has(nextBufID)) {
        throw new Error(`managed buffer with ID [${nextBufID}] already exists`);
      }
      instanceBuffers.set(nextBufID, buffer);
      return { id: nextBufID, buffer };
    }
    deleteBuffer(componentIdx2, bufferID) {
      _debugLog("[BufferManager#deleteBuffer()] args", { componentIdx: componentIdx2, bufferID });
      return this.#buffers.get(componentIdx2)?.delete(bufferID);
    }
  }
  const BUFFER_MGR = new BufferManager();
  class FutureWritableEnd extends FutureEnd {
    #globalFutureMapRep;
    #futureTableIdx;
    #isHostOwned;
    #hostInjectFn;
    #elemMeta;
    #handle;
    #promise;
    target;
    constructor(args) {
      _debugLog("[FutureWritableEnd#constructor()] args", args);
      super(args);
      if (!args.elemMeta) {
        throw new Error("missing/invalid element meta");
      }
      this.#elemMeta = args.elemMeta;
      if (args.tableIdx === void 0) {
        throw new Error("missing index for future table idx");
      }
      this.#futureTableIdx = args.tableIdx;
      this.#hostInjectFn = args.hostInjectFn;
      this.#isHostOwned = args.hostOwned;
    }
    isReadable() {
      return false;
    }
    isWritable() {
      return true;
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    getElemMeta() {
      return { ...this.#elemMeta };
    }
    futureTableIdx() {
      return this.#futureTableIdx;
    }
    setFutureTableIdx(idx) {
      this.#futureTableIdx = idx;
    }
    globalFutureMapRep() {
      return this.#globalFutureMapRep;
    }
    setGlobalFutureMapRep(rep2) {
      this.#globalFutureMapRep = rep2;
    }
    waitableIdx() {
      return this.getWaitable().idx();
    }
    setWaitableIdx(idx) {
      const w = this.getWaitable();
      w.setIdx(idx);
      w.setTarget(`waitable for FutureWritableEnd(waitable [${idx}])`);
    }
    handle() {
      return this.#handle;
    }
    setHandle(h) {
      this.#handle = h;
    }
    setHostInjectFn(f) {
      if (this.#hostInjectFn) {
        throw new Error("host injection fn is already set");
      }
      this.#hostInjectFn = f;
    }
    promise() {
      if (this.#promise) {
        return this.#promise;
      }
      this.#promise = new FutureValue(
        () => this.hostRead({ stringEncoding: "utf8" })
      );
      return this.#promise;
    }
    cancel() {
      _debugLog("[FutureEnd#cancel()]");
      this.resetAndNotifyPending(FutureEnd.CopyResult.CANCELLED);
    }
    _write(args) {
      const { buffer, onCopyDoneFn, componentIdx: componentIdx2 } = args;
      if (!buffer) {
        throw new Error("missing buffer for future write");
      }
      if (buffer.remaining() !== 1) {
        throw new Error("invalid remaining capacity for pending buffer");
      }
      if (this.isDropped()) {
        throw new Error("cannot write to dropped future");
      }
      if (this.isPeerDropped()) {
        onCopyDoneFn(FutureEnd.CopyResult.DROPPED);
        return;
      }
      const meta = this.getPendingBufferMeta();
      if (!meta) {
        throw new Error("missing pending buffer metadata");
      }
      if (!meta.buffer) {
        this.setPendingBufferMeta({
          buffer,
          componentIdx: componentIdx2,
          isWrite: true,
          onCopyDoneFn
        });
        return;
      }
      if (componentIdx2 === meta.componentIdx && componentIdx2 !== -1 && !(this.#elemMeta.isNone || this.#elemMeta.isNumeric)) {
        throw new WebAssemblyRuntimeError("cannot read from and write to intra-component future");
      }
      const transferResources = buffer.componentIdx() !== -1 && meta.buffer.componentIdx() !== -1;
      meta.buffer.write(buffer.read(1, { transferResources }), { transferResources });
      this.resetAndNotifyPending(FutureEnd.CopyResult.COMPLETED);
      onCopyDoneFn(FutureEnd.CopyResult.COMPLETED);
    }
    guestWrite(args) {
      _debugLog("[FutureWritableEnd#guestWrite()] args", args);
      const {
        componentIdx: componentIdx2,
        stringEncoding,
        getReallocFn,
        isAsync,
        memory,
        realloc,
        ptr,
        data
      } = args;
      const elemMeta = {
        ...args.elemMeta ?? this.#elemMeta,
        stringEncoding: stringEncoding ?? this.#elemMeta.stringEncoding,
        getReallocFn: args.getReallocFn ?? this.#elemMeta.getReallocFn
      };
      if (elemMeta.isBorrowed) {
        throw new Error("cannot call future.read on a borrow");
      }
      let buffer = args.buffer;
      if (!buffer) {
        const createBufferRes = BUFFER_MGR.createBuffer({
          componentIdx: componentIdx2,
          memory,
          realloc,
          start: ptr,
          data,
          count: 1,
          isReadable: this.isWritable(),
          isWritable: this.isReadable(),
          elemMeta
        });
        buffer = createBufferRes.buffer;
      }
      const futureEvent = (res) => {
        if (buffer.remaining() === 0) {
          if (res !== FutureEnd.CopyResult.COMPLETED) {
            throw new Error("invalid buffer state, expected zero remaining post-completion");
          }
        } else {
          if (res === FutureEnd.CopyResult.COMPLETED) {
            throw new Error("invalid buffer state, expected 1 remaining post-completion");
          }
        }
        if (res === FutureEnd.CopyResult.DROPPED || res === FutureEnd.CopyResult.COMPLETED) {
          this.setCopyState(FutureEnd.CopyState.DONE);
        } else {
          this.setCopyState(FutureEnd.CopyState.IDLE);
        }
        return { code: ASYNC_EVENT_CODE.FUTURE_WRITE, payload0: this.waitableIdx(), payload1: res };
      };
      const onCopyDoneFn = (res) => {
        this.setPendingEvent(() => futureEvent(res));
      };
      this._write({
        buffer,
        onCopyDoneFn,
        componentIdx: componentIdx2
      });
      return { buffer };
    }
    async hostWrite(args) {
      const { stringEncoding, value, getReallocFn } = args;
      const { buffer } = await this.guestWrite({
        stringEncoding,
        getReallocFn,
        // TODO: support sync host writes
        isAsync: true,
        data: [value],
        componentIdx: -1,
        componentIdx: -1
      });
      if (!this.hasPendingEvent()) {
        this.setCopyState(FutureEnd.CopyState.ASYNC_COPYING);
        await new Promise((resolve2) => {
          let waitInterval = setInterval(() => {
            if (!this.hasPendingEvent()) {
              return;
            }
            clearInterval(waitInterval);
            resolve2();
          });
        });
        if (!this.hasPendingEvent()) {
          throw new Error("missing pending event after blocked future write");
        }
      }
      const { code, payload0: index, payload1: payload } = this.getPendingEvent();
      if (code !== ASYNC_EVENT_CODE.FUTURE_WRITE) {
        throw new Error(`mismatched event code [${code}] for host future write`);
      }
      if (index !== this.waitableIdx()) {
        throw new Error("mismatched future end index");
      }
      return payload === FutureEnd.CopyResult.COMPLETED;
    }
    drop() {
      if (this.isWritable() && !this.isDoneState()) {
        throw new WebAssemblyRuntimeError("cannot drop future write end without first writing a value");
      }
      super.drop();
      this.#hostInjectFn?.drop?.();
    }
  }
  class FutureReadableEnd extends FutureEnd {
    #globalFutureMapRep;
    #futureTableIdx;
    #isHostOwned;
    #hostInjectFn;
    #elemMeta;
    #handle;
    #promise;
    target;
    constructor(args) {
      _debugLog("[FutureReadableEnd#constructor()] args", args);
      super(args);
      if (!args.elemMeta) {
        throw new Error("missing/invalid element meta");
      }
      this.#elemMeta = args.elemMeta;
      if (args.tableIdx === void 0) {
        throw new Error("missing index for future table idx");
      }
      this.#futureTableIdx = args.tableIdx;
      this.#hostInjectFn = args.hostInjectFn;
      this.#isHostOwned = args.hostOwned;
    }
    isReadable() {
      return true;
    }
    isWritable() {
      return false;
    }
    setTarget(tgt) {
      this.target = tgt;
    }
    getElemMeta() {
      return { ...this.#elemMeta };
    }
    futureTableIdx() {
      return this.#futureTableIdx;
    }
    setFutureTableIdx(idx) {
      this.#futureTableIdx = idx;
    }
    globalFutureMapRep() {
      return this.#globalFutureMapRep;
    }
    setGlobalFutureMapRep(rep2) {
      this.#globalFutureMapRep = rep2;
    }
    waitableIdx() {
      return this.getWaitable().idx();
    }
    setWaitableIdx(idx) {
      const w = this.getWaitable();
      w.setIdx(idx);
      w.setTarget(`waitable for FutureReadableEnd(waitable [${idx}])`);
    }
    handle() {
      return this.#handle;
    }
    setHandle(h) {
      this.#handle = h;
    }
    setHostInjectFn(f) {
      if (this.#hostInjectFn) {
        throw new Error("host injection fn is already set");
      }
      this.#hostInjectFn = f;
    }
    promise() {
      if (this.#promise) {
        return this.#promise;
      }
      this.#promise = new FutureValue(
        () => this.hostRead({ stringEncoding: "utf8" })
      );
      return this.#promise;
    }
    cancel() {
      _debugLog("[FutureEnd#cancel()]");
      this.resetAndNotifyPending(FutureEnd.CopyResult.CANCELLED);
    }
    _read(args) {
      const { buffer, onCopyDoneFn, componentIdx: componentIdx2 } = args;
      if (!buffer) {
        throw new Error("missing buffer for future read");
      }
      if (this.isDropped()) {
        throw new Error("cannot read from dropped future");
      }
      if (buffer.remaining() !== 1) {
        throw new Error(`invalid remaining values in buffer (expecetd one, received [${buffer.remaining()}]`);
      }
      const meta = this.getPendingBufferMeta();
      if (!meta) {
        throw new Error("missing pending buffer metadata");
      }
      if (!meta.buffer) {
        this.setPendingBufferMeta({
          buffer,
          componentIdx: componentIdx2,
          isWrite: false,
          onCopyDoneFn
        });
        return;
      }
      if (componentIdx2 === meta.componentIdx && componentIdx2 !== -1 && !(this.#elemMeta.isNone || this.#elemMeta.isNumeric)) {
        throw new WebAssemblyRuntimeError("cannot read from and write to intra-component future");
      }
      const transferResources = buffer.componentIdx() !== -1 && meta.buffer.componentIdx() !== -1;
      buffer.write(meta.buffer.read(1, { transferResources }), { transferResources });
      this.resetAndNotifyPending(FutureEnd.CopyResult.COMPLETED);
      onCopyDoneFn(FutureEnd.CopyResult.COMPLETED);
    }
    // TODO: rename, guestRead also handles host reads (when data is present)...
    guestRead(args) {
      _debugLog("[FutureReadableEnd#guestRead()] args", args);
      const {
        componentIdx: componentIdx2,
        stringEncoding,
        memory,
        realloc,
        ptr,
        data
      } = args;
      const elemMeta = {
        ...args.elemMeta ?? this.#elemMeta,
        stringEncoding: stringEncoding ?? this.#elemMeta.stringEncoding,
        getReallocFn: args.getReallocFn ?? this.#elemMeta.getReallocFn
      };
      if (elemMeta.isBorrowed) {
        throw new Error("cannot call future.read on a borrow");
      }
      let buffer = args.buffer;
      if (!buffer) {
        const createBufferRes = BUFFER_MGR.createBuffer({
          componentIdx: componentIdx2,
          memory,
          realloc,
          start: ptr,
          data,
          count: 1,
          isReadable: this.isWritable(),
          isWritable: this.isReadable(),
          elemMeta
        });
        buffer = createBufferRes.buffer;
      }
      const futureEvent = (res) => {
        if (buffer.remaining() === 0) {
          if (res !== FutureEnd.CopyResult.COMPLETED) {
            throw new Error("invalid buffer state, expected zero remaining post-completion");
          }
        } else {
          if (res === FutureEnd.CopyResult.COMPLETED) {
            throw new Error("invalid buffer state, expected 1 remaining post-completion");
          }
        }
        if (res === FutureEnd.CopyResult.DROPPED || res === FutureEnd.CopyResult.COMPLETED) {
          this.setCopyState(FutureEnd.CopyState.DONE);
        } else {
          this.setCopyState(FutureEnd.CopyState.IDLE);
        }
        return { code: ASYNC_EVENT_CODE.FUTURE_READ, payload0: this.waitableIdx(), payload1: res };
      };
      const isReadableEnd = this.isReadable();
      const onCopyDoneFn = (res) => {
        if (res === FutureEnd.CopyResult.DROPPED && isReadableEnd) {
          throw new Error("cannot read from a dropped future");
        }
        this.setPendingEvent(() => futureEvent(res));
      };
      let injectedWritePromise;
      if (this.#hostInjectFn) {
        injectedWritePromise = this.#hostInjectFn({ count: 1 });
      }
      this._read({
        buffer,
        onCopyDoneFn,
        componentIdx: componentIdx2
      });
      if (injectedWritePromise) {
        injectedWritePromise.then(
          (cleanupFn) => cleanupFn(),
          (err) => this.setPendingEvent(() => {
            throw err;
          })
        );
      }
      return { buffer };
    }
    async hostRead(args) {
      const { stringEncoding } = args;
      const { buffer } = await this.guestRead({
        stringEncoding,
        isAsync: true,
        data: [],
        componentIdx: -1
      });
      if (!this.hasPendingEvent()) {
        this.setCopyState(FutureEnd.CopyState.ASYNC_COPYING);
        await new Promise((resolve2) => {
          let waitInterval = setInterval(() => {
            if (!this.hasPendingEvent()) {
              return;
            }
            clearInterval(waitInterval);
            resolve2();
          });
        });
        if (!this.hasPendingEvent()) {
          throw new Error("missing pending event after blocked future read");
        }
      }
      const { code, payload0: index, payload1: payload } = this.getPendingEvent();
      if (code !== ASYNC_EVENT_CODE.FUTURE_READ) {
        throw new Error(`mismatched event code [${code}] for host future read`);
      }
      if (index !== this.waitableIdx()) {
        throw new Error("mismatched future end index");
      }
      const vs = buffer.read(1);
      if (vs.length !== 1) {
        throw new Error("multiple results from future");
      }
      const componentIdx2 = this.getWaitable().componentIdx();
      if (componentIdx2 !== -1) {
        await getOrCreateAsyncState(componentIdx2).waitForExclusiveRelease();
      }
      return { value: vs[0] };
    }
    drop() {
      super.drop();
      this.#hostInjectFn?.drop?.();
    }
  }
  class InternalFuture {
    #globalFutureMapRep;
    #pendingBufferMeta = {};
    // Shared between read and write ends
    #elemMeta;
    #readEnd;
    #writeEnd;
    constructor(args) {
      _debugLog("[InternalFuture#constructor()] args", args);
      if (!args.elemMeta) {
        throw new Error("missing/invalid future element metadata");
      }
      if (args.tableIdx === void 0) {
        throw new Error("missing/invalid future table idx");
      }
      if (!args.readWaitable) {
        throw new Error("missing/invalid read waitable");
      }
      if (!args.writeWaitable) {
        throw new Error("missing/invalid write waitable");
      }
      const {
        tableIdx: tableIdx2,
        elemMeta,
        readWaitable,
        writeWaitable
      } = args;
      this.#elemMeta = args.elemMeta;
      this.#readEnd = new FutureReadableEnd({
        tableIdx: tableIdx2,
        elemMeta: this.#elemMeta,
        pendingBufferMeta: this.#pendingBufferMeta,
        target: "future read end (@ init)",
        waitable: readWaitable,
        // Only in-component read-ends need the host inject fn if provided,
        // as that function will *inject* a write when the future is checked
        // from inside the guest.
        hostInjectFn: args.hostInjectFn,
        isPeerDroppedFn: () => this.#writeEnd?.isDropped() ?? false,
        notifyPeerDroppedFn: () => this.#writeEnd?.notifyDropped()
      });
      this.#writeEnd = new FutureWritableEnd({
        tableIdx: tableIdx2,
        elemMeta: this.#elemMeta,
        pendingBufferMeta: this.#pendingBufferMeta,
        target: "future write end (@ init)",
        waitable: writeWaitable,
        hostOwned: true,
        isPeerDroppedFn: () => this.#readEnd.isDropped(),
        notifyPeerDroppedFn: () => this.#readEnd.notifyDropped()
      });
    }
    elemMeta() {
      return this.#elemMeta;
    }
    readEnd() {
      return this.#readEnd;
    }
    writeEnd() {
      return this.#writeEnd;
    }
    globalFutureMapRep() {
      return this.#globalFutureMapRep;
    }
    setGlobalFutureMapRep(rep2) {
      this.#globalFutureMapRep = rep2;
      this.#readEnd.setGlobalFutureMapRep(rep2);
      this.#writeEnd.setGlobalFutureMapRep(rep2);
    }
  }
  function createFuture(cstate, args) {
    _debugLog("[createFuture()] args", args);
    const { tableIdx: tableIdx2, elemMeta, hostInjectFn } = args;
    if (tableIdx2 === void 0) {
      throw new Error("missing table idx while adding future");
    }
    if (elemMeta === void 0) {
      throw new Error("missing element metadata while adding future");
    }
    const { table: futureTable, componentIdx: componentIdx2 } = FUTURE_TABLES[tableIdx2];
    if (!futureTable) {
      throw new Error(`missing global future table lookup for table [${tableIdx2}] while creating future`);
    }
    if (componentIdx2 !== cstate.componentIdx()) {
      throw new Error("component idx mismatch while creating future");
    }
    const readWaitable = cstate.createWaitable();
    const writeWaitable = cstate.createWaitable();
    const future = new InternalFuture({
      tableIdx: tableIdx2,
      componentIdx: cstate.componentIdx(),
      elemMeta,
      readWaitable,
      writeWaitable,
      hostInjectFn
    });
    future.setGlobalFutureMapRep(FUTURES.insert(future));
    const readEnd = future.readEnd();
    readEnd.setWaitableIdx(cstate.handles.insert(readEnd));
    readEnd.setHandle(futureTable.insert(readEnd));
    if (readEnd.futureTableIdx() !== tableIdx2) {
      throw new Error("unexpectedly mismatched future table");
    }
    const readEndWaitableIdx = readEnd.waitableIdx();
    const readEndHandle = readEnd.handle();
    readWaitable.setTarget(`waitable for read end (waitable [${readEndWaitableIdx}])`);
    readEnd.setTarget(`future read end (waitable [${readEndWaitableIdx}])`);
    const writeEnd = future.writeEnd();
    writeEnd.setWaitableIdx(cstate.handles.insert(writeEnd));
    writeEnd.setHandle(futureTable.insert(writeEnd));
    if (writeEnd.futureTableIdx() !== tableIdx2) {
      throw new Error("unexpectedly mismatched future table");
    }
    const writeEndWaitableIdx = writeEnd.waitableIdx();
    const writeEndHandle = writeEnd.handle();
    writeWaitable.setTarget(`waitable for future write end (waitable [${writeEndWaitableIdx}])`);
    writeEnd.setTarget(`future write end (waitable [${writeEndWaitableIdx}])`);
    return {
      writeEnd,
      writeEndWaitableIdx,
      writeEndHandle,
      readEndWaitableIdx,
      readEndHandle,
      readEnd
    };
  }
  function _trackHostOperation(operation) {
    const result = operation();
    if (result === null || typeof result !== "object" && typeof result !== "function" || typeof result.then !== "function") {
      return result;
    }
    STORE_ASYNC_STATE.pendingHostOperations++;
    const tracked = Promise.resolve(result).finally(() => {
      STORE_ASYNC_STATE.pendingHostOperations--;
      if (STORE_ASYNC_STATE.pendingHostOperations < 0) {
        throw new Error("negative pending host operation count");
      }
      for (const state of ASYNC_STATE.values()) {
        state.runTickLoop();
      }
      _checkForDeadlock();
    });
    for (const sym of [Symbol.asyncDispose, symbolDispose3]) {
      if (typeof sym === "symbol" && typeof result[sym] === "function") {
        tracked[sym] = () => result[sym]();
      }
    }
    return tracked;
  }
  const hasOwnProperty = Object.prototype.hasOwnProperty;
  function getErrorPayload(e) {
    if (e && hasOwnProperty.call(e, "payload")) return e.payload;
    if (e instanceof Error) throw e;
    return e;
  }
  function _genFutureHostInjectFn(genArgs) {
    const { promise: promise2, hostWriteEnd, stringEncoding, getReallocFn } = genArgs;
    if (promise2 instanceof Promise) {
      promise2.catch(() => {
      });
    }
    let done;
    let delivered = false;
    const inject = async function generateFutureHostInject(args) {
      let { count: count2 } = args;
      if (count2 !== 1) {
        throw new Error("invalid count");
      }
      if (done) {
        return () => {
          throw new Error("cannot inject write: future already completed");
        };
      }
      if (hostWriteEnd.isDoneState()) {
        return () => {
          throw new Error("cannot inject write: host must write to future before closing");
        };
      }
      let value;
      try {
        value = await _trackHostOperation(() => promise2);
      } catch (err) {
        if (hostWriteEnd.isPeerDropped()) {
          return () => {
          };
        }
        const elemMeta = hostWriteEnd.getElemMeta();
        if (!elemMeta.payloadTypeName?.startsWith("Result(")) {
          _debugLog("failed to inject host write", err);
          throw new Error("cannot inject write: promise failed");
        }
        value = { tag: "err", val: getErrorPayload(err) };
      }
      if (hostWriteEnd.isPeerDropped()) {
        return () => {
        };
      }
      try {
        if (value && typeof value === "object" && value[NESTED_FUTURE_SYMBOL]) {
          value = Promise.resolve(value);
        }
        delivered = await hostWriteEnd.hostWrite({ stringEncoding, value, getReallocFn });
      } catch (err) {
        _debugLog("failed to inject host write", err);
        throw new Error("cannot inject write: promise failed");
      }
      hostWriteEnd.getPendingEvent();
      hostWriteEnd.drop();
      return () => {
        if (hostWriteEnd.hasPendingEvent()) {
          hostWriteEnd.getPendingEvent();
        }
      };
    };
    inject.drop = () => {
      if (!delivered) {
        _disposeHostValue(promise2);
      }
    };
    return inject;
  }
  function _isFutureLowerableObject(obj) {
    if (typeof obj !== "object") {
      return false;
    }
    return obj instanceof Promise || "then" in obj && typeof obj.then === "function";
  }
  function _lowerFlatFuture(meta) {
    const {
      componentIdx: componentIdx2,
      futureTableIdx,
      elemMeta,
      futureNestingLevel
    } = meta;
    return function _lowerFlatFutureInner(ctx) {
      _debugLog("[_lowerFlatFuture()] args", { ctx });
      let future = ctx.vals[0];
      if (!future) {
        throw new Error("missing external future value");
      }
      if (!_isFutureLowerableObject(future)) {
        future = Promise.resolve(future);
      }
      let globalRep = future[symbolRscRep];
      let waitableIdx;
      if (globalRep) {
        const hostFuture = FUTURES.get(globalRep);
        if (!hostFuture) {
          throw new Error(`missing host future with global rep [${globalRep}]`);
        }
        waitableIdx = hostFuture.getFutureEndWaitableIdx();
      } else {
        const cstate = getOrCreateAsyncState(componentIdx2);
        if (!cstate) {
          throw new Error(`missing async state for component [${componentIdx2}]`);
        }
        elemMeta.stringEncoding = "utf8";
        let outermostReadEnd;
        let nestingLevel = 0;
        while (nestingLevel >= 0) {
          const { writeEnd, writeEndWaitableIdx, readEnd, readEndWaitableIdx } = createFuture(cstate, {
            tableIdx: futureTableIdx,
            elemMeta
          });
          const hostInjectFn = _genFutureHostInjectFn({
            promise: future,
            stringEncoding: elemMeta.stringEncoding,
            hostWriteEnd: writeEnd
          });
          readEnd.setHostInjectFn(hostInjectFn);
          outermostReadEnd = readEnd;
          future = {
            [NESTED_FUTURE_SYMBOL]: true,
            readEndWaitableIdx,
            writeEndWaitableIdx,
            futureTableIdx,
            componentIdx: componentIdx2
          };
          nestingLevel--;
        }
        waitableIdx = outermostReadEnd.waitableIdx();
      }
      if (ctx.storagePtr) {
        ctx.vals[0] = waitableIdx;
        _lowerFlatU32(ctx);
      }
      return waitableIdx;
    };
  }
  const STREAMS = new RepTable({ target: "global stream map" });
  class StreamReadableEnd extends StreamEnd {
    #copying = false;
    #done = false;
    #elemMeta = null;
    // held by both write and read ends
    #pendingBufferMeta = null;
    // table index that the stream is in (can change after a stream transfer)
    #streamTableIdx;
    // handle (index) inside the given table (can change after a stream transfer)
    #handle;
    // internal stream (which has both ends) rep
    #globalStreamMapRep;
    // only populated for lowered (read) stream ends
    #hostInjectFn;
    #hostDropFn;
    #hostCancelFn;
    // only populated for the write side of a lowered read stream end
    #isHostOwned;
    #result = null;
    #sourceRebufferFn = null;
    #endOfStream = false;
    #rejectedLength = null;
    constructor(args) {
      _debugLog("[StreamReadableEnd#constructor()] args", args);
      super(args);
      if (!args.elemMeta) {
        throw new Error("missing/invalid element meta");
      }
      this.#elemMeta = args.elemMeta;
      if (!args.pendingBufferMeta) {
        throw new Error("missing/invalid shared pending buffer meta");
      }
      this.#pendingBufferMeta = args.pendingBufferMeta;
      if (args.tableIdx === void 0) {
        throw new Error("missing index for stream table idx");
      }
      this.#streamTableIdx = args.tableIdx;
      this.#hostInjectFn = args.hostInjectFn;
      this.#isHostOwned = args.hostOwned;
    }
    streamTableIdx() {
      return this.#streamTableIdx;
    }
    setStreamTableIdx(idx) {
      this.#streamTableIdx = idx;
    }
    handle() {
      return this.#handle;
    }
    setHandle(h) {
      this.#handle = h;
    }
    globalStreamMapRep() {
      return this.#globalStreamMapRep;
    }
    setGlobalStreamMapRep(rep2) {
      this.#globalStreamMapRep = rep2;
    }
    waitableIdx() {
      return this.getWaitable().idx();
    }
    setWaitableIdx(idx) {
      const w = this.getWaitable();
      w.setIdx(idx);
      w.setTarget(`waitable for read end (waitable [${idx}])`);
    }
    setHostInjectFn(f) {
      if (this.#hostInjectFn) {
        throw new Error("host injection fn is already set");
      }
      this.#hostInjectFn = f;
    }
    setHostDropFn(f) {
      if (this.#hostDropFn) {
        throw new Error("host drop fn is already set");
      }
      this.#hostDropFn = f;
    }
    setHostCancelFn(f) {
      this.#hostCancelFn = f;
    }
    hasHostInject() {
      return !!this.#hostInjectFn;
    }
    setSourceRebufferFn(f) {
      this.#sourceRebufferFn = f;
    }
    getElemMeta() {
      return { ...this.#elemMeta };
    }
    isReadable() {
      return true;
    }
    isWritable() {
      return false;
    }
    isDoneState() {
      return this.getCopyState() === StreamEnd.CopyState.DONE;
    }
    isCancelledState() {
      return this.getCopyState() === StreamEnd.CopyState.CANCELLED;
    }
    isIdleState() {
      return this.getCopyState() === StreamEnd.CopyState.IDLE;
    }
    async read(opts = 1) {
      _debugLog("[StreamReadableEnd#read()]");
      if (this.#endOfStream) {
        return { value: void 0, done: true };
      }
      let { count: count2, rejectLength, dropAfterCopy } = this.#readOpts(opts);
      const newResult = promiseWithResolvers();
      if (this.#result) {
        try {
          const p = this.#result.promise;
          this.#result = newResult;
          await p;
        } catch (err) {
          _debugLog("[StreamReadableEnd#read()] error waiting for previous read", err);
        }
      } else {
        this.#result = newResult;
      }
      const { promise: promise2, resolve: resolve2, reject: reject2 } = newResult;
      count2 = Math.min(count2, ManagedBuffer.MAX_LENGTH);
      try {
        const { id: bufferID, buffer } = BUFFER_MGR.createBuffer({
          componentIdx: -1,
          // componentIdx of -1 indicates the host
          count: count2,
          isReadable: false,
          isWritable: true,
          // we need to write out the pending buffer (if present)
          elemMeta: this.#elemMeta,
          data: []
        });
        buffer.setTarget(`host stream read buffer (id [${bufferID}], count [${count2}])`);
        let packedResult;
        packedResult = await this.copy({
          isAsync: true,
          count: count2,
          bufferID,
          buffer,
          eventCode: ASYNC_EVENT_CODE.STREAM_READ,
          componentIdx: -1,
          rejectLength,
          dropAfterCopy
        });
        if (packedResult === ASYNC_BLOCKED_CODE) {
          await new Promise((resolve3) => {
            let waitInterval = setInterval(() => {
              if (!this.hasPendingEvent()) {
                return;
              }
              clearInterval(waitInterval);
              resolve3();
            });
          });
          if (!this.hasPendingEvent()) {
            throw new Error("missing pending event after blocked stream read");
          }
          const event = this.getPendingEvent();
          if (!event) {
            throw new Error("missing pending event after blocked stream read");
          }
          const { code, payload0: index, payload1: payload } = event;
          if (code !== ASYNC_EVENT_CODE.STREAM_READ) {
            throw new Error(`mismatched event code [${code}] for host stream read`);
          }
          if (index !== this.waitableIdx()) {
            throw new Error("invalid stream end index");
          }
          if (event.rejectedLength !== void 0) {
            this.#rejectedLength = event.rejectedLength;
          }
          packedResult = payload;
          if (packedResult === ASYNC_BLOCKED_CODE) {
            throw new Error("unexpected double block during read");
          }
        }
        const resultKind = packedResult & 15;
        const transferred = packedResult >> 4;
        const componentIdx2 = this.getWaitable().componentIdx();
        if (componentIdx2 !== -1) {
          await getOrCreateAsyncState(componentIdx2).waitForExclusiveRelease();
        }
        if (resultKind === StreamEnd.CopyResult.DROPPED) {
          this.#endOfStream = true;
        }
        if (transferred > 0) {
          const values = buffer.read(transferred);
          const { typedArray } = this.#elemMeta;
          const value = typedArray === void 0 ? count2 === 1 ? values[0] : values : new typedArray(values);
          this.#result = null;
          resolve2({ value, done: false });
        } else {
          this.#result = null;
          resolve2({ value: void 0, done: true });
        }
      } catch (err) {
        _debugLog("[StreamReadableEnd#read()] error", err);
        reject2(err);
      }
      const result = await promise2;
      const rejectedLength = this.#rejectedLength;
      this.#rejectedLength = null;
      if (rejectedLength !== null) {
        result.rejectedLength = rejectedLength;
      }
      return result;
    }
    #readOpts(opts) {
      const count2 = opts === void 0 ? 1 : typeof opts === "number" ? opts : opts && typeof opts === "object" ? opts.count ?? 1 : void 0;
      const rejectLength = opts && typeof opts === "object" ? opts.rejectLength : void 0;
      if (!Number.isInteger(count2) || count2 < (rejectLength !== void 0 ? 0 : 1)) {
        throw new TypeError(`invalid stream read count [${count2}]`);
      }
      if (rejectLength !== void 0 && (!Number.isInteger(rejectLength) || rejectLength < 0)) {
        throw new TypeError(`invalid stream read reject length [${rejectLength}]`);
      }
      const dropAfterCopy = opts && typeof opts === "object" ? opts.dropAfterCopy === true : false;
      return { count: count2, rejectLength, dropAfterCopy };
    }
    _read(args) {
      const { buffer, onCopyDoneFn, onCopyFn, componentIdx: componentIdx2, rejectLength, dropAfterCopy } = args;
      if (this.isDropped()) {
        onCopyDoneFn(StreamEnd.CopyResult.DROPPED);
        return;
      }
      if (!this.#pendingBufferMeta.buffer) {
        this.setPendingBufferMeta({
          componentIdx: componentIdx2,
          buffer,
          onCopyFn,
          onCopyDoneFn,
          rejectLength,
          dropAfterCopy
        });
        return;
      }
      const pendingElemMeta = this.#pendingBufferMeta.buffer.getElemMeta();
      const newBufferElemMeta = buffer.getElemMeta();
      if (pendingElemMeta.payloadTypeName !== newBufferElemMeta.payloadTypeName) {
        throw new WebAssemblyRuntimeError("stream end type does not match internal buffer");
      }
      if (newBufferElemMeta.stringEncoding === void 0 || pendingElemMeta.stringEncoding === void 0) {
        const encoding = pendingElemMeta.stringEncoding ?? newBufferElemMeta.stringEncoding;
        if (encoding === void 0) {
          throw new Error("both writer & reader missing string encoding");
        }
        newBufferElemMeta.stringEncoding = encoding;
        pendingElemMeta.stringEncoding = encoding;
      }
      const pendingElemIsNoneOrNumeric = pendingElemMeta.isNone || pendingElemMeta.isNumeric;
      if (this.#pendingBufferMeta.componentIdx === buffer.componentIdx() && buffer.componentIdx() !== -1 && !pendingElemIsNoneOrNumeric) {
        throw new WebAssemblyRuntimeError("cannot read from and write to intra-component future/stream with non-numeric payload");
      }
      const pendingRemaining = this.#pendingBufferMeta.buffer.remaining();
      const shouldDropAfterCopy = dropAfterCopy || this.#pendingBufferMeta.dropAfterCopy;
      let transferred = false;
      if (pendingRemaining > 0) {
        const bufferRemaining = buffer.remaining();
        if (rejectLength !== void 0 && pendingRemaining > rejectLength) {
          this.resetAndNotifyPending(StreamEnd.CopyResult.DROPPED);
          onCopyDoneFn(StreamEnd.CopyResult.DROPPED, pendingRemaining);
          return;
        }
        if (bufferRemaining > 0) {
          const count2 = Math.min(pendingRemaining, bufferRemaining);
          const transferResources = buffer.componentIdx() !== -1 && this.#pendingBufferMeta.buffer.componentIdx() !== -1;
          buffer.write(
            this.#pendingBufferMeta.buffer.read(count2, { transferResources }),
            { transferResources }
          );
          this.#pendingBufferMeta.onCopyFn(
            () => this.resetPendingBufferMeta(),
            shouldDropAfterCopy ? StreamEnd.CopyResult.DROPPED : StreamEnd.CopyResult.COMPLETED
          );
          transferred = true;
        }
        onCopyDoneFn(
          shouldDropAfterCopy ? StreamEnd.CopyResult.DROPPED : StreamEnd.CopyResult.COMPLETED
        );
        return;
      }
      this.resetAndNotifyPending(StreamEnd.CopyResult.COMPLETED);
      this.setPendingBufferMeta({ componentIdx: componentIdx2, buffer, onCopyFn, onCopyDoneFn, rejectLength, dropAfterCopy });
    }
    setupCopy(args) {
      const {
        memory,
        ptr,
        count: count2,
        eventCode,
        componentIdx: componentIdx2,
        skipStateCheck
      } = args;
      if (eventCode === void 0) {
        throw new Error("missing/invalid event code");
      }
      let buffer = args.buffer;
      let bufferID = args.bufferID;
      if (!skipStateCheck) {
        if (this.isCopying()) {
          throw new WebAssemblyRuntimeError("cannot have concurrent operations active on a future/stream");
        }
        if (this.getCopyState() !== StreamEnd.CopyState.IDLE) {
          throw new Error(`stream copy state is not idle`);
        }
      }
      const elemMeta = args.elemMeta ?? this.getElemMeta();
      if (elemMeta.isBorrowed) {
        throw new Error("borrowed types cannot be sent over streams");
      }
      if (!buffer) {
        const newBufferMeta = BUFFER_MGR.createBuffer({
          componentIdx: componentIdx2,
          memory,
          start: ptr,
          count: count2,
          // If creating a buffer for a write operation, the buffer we are encapsulating
          // is a *readable* buffer from the view of the component (as it has written to that buffer data that)
          // should be sent out
          isReadable: this.isWritable(),
          // If creating a buffer for a read operation, the buffer we are encapsulating
          // is a *writable* buffer from the view of the component (as it has prepared space to receive data)
          isWritable: this.isReadable(),
          elemMeta
        });
        bufferID = newBufferMeta.id;
        buffer = newBufferMeta.buffer;
        buffer.setTarget(`component [${componentIdx2}] StreamReadableEnd buffer (id [${bufferID}], count [${count2}], eventCode [${eventCode}])`);
      }
      const streamEnd = this;
      const processFn = (result, reclaimBufferFn, rejectedLength) => {
        if (reclaimBufferFn) {
          reclaimBufferFn();
        }
        if (result === StreamEnd.CopyResult.COMPLETED && streamEnd.getCopyState() === StreamEnd.CopyState.CANCELLING_COPY && !streamEnd.hasHostInject()) {
          result = StreamEnd.CopyResult.CANCELLED;
        }
        if (result === StreamEnd.CopyResult.DROPPED) {
          streamEnd.setCopyState(StreamEnd.CopyState.DONE);
        } else {
          streamEnd.setCopyState(StreamEnd.CopyState.IDLE);
        }
        if (result < 0 || result >= 16) {
          throw new Error(`unsupported stream copy result [${result}]`);
        }
        if (buffer.processed >= ManagedBuffer.MAX_LENGTH) {
          throw new Error(`processed count [${buf.length}] greater than max length`);
        }
        if (buffer.length > 2 ** 28) {
          throw new Error("buffer uses reserved space");
        }
        const packedResult = Number(buffer.processed) << 4 | result;
        const event = { code: eventCode, payload0: streamEnd.waitableIdx(), payload1: packedResult };
        if (rejectedLength !== void 0) {
          event.rejectedLength = rejectedLength;
        }
        return event;
      };
      const onCopyFn = (reclaimBufferFn, result = StreamEnd.CopyResult.COMPLETED) => {
        streamEnd.setPendingEvent(() => {
          return processFn(result, reclaimBufferFn);
        });
      };
      const onCopyDoneFn = (result, rejectedLength) => {
        streamEnd.setPendingEvent(() => {
          return processFn(result, void 0, rejectedLength);
        });
      };
      return { bufferID, buffer, onCopyFn, onCopyDoneFn };
    }
    copy(args) {
      const {
        isAsync,
        memory,
        componentIdx: componentIdx2,
        ptr,
        count: count2,
        eventCode,
        initial,
        skipStateCheck,
        stringEncoding,
        reallocFn,
        rejectLength,
        elemMeta,
        dropAfterCopy,
        deferSyncFinish
      } = args;
      if (eventCode === void 0) {
        throw new TypeError("missing/invalid event code");
      }
      const copyElemMeta = elemMeta ? { ...elemMeta, payloadTypeName: this.#elemMeta.payloadTypeName } : this.#elemMeta;
      if (copyElemMeta.stringEncoding === void 0 && stringEncoding) {
        copyElemMeta.stringEncoding = stringEncoding;
      }
      if (copyElemMeta.stringEncoding && stringEncoding && copyElemMeta.stringEncoding !== stringEncoding) {
        throw new Error(`inconsistent string encoding (previously [${copyElemMeta.stringEncoding}], now [${stringEncoding}])`);
      }
      if (args.getReallocFn && copyElemMeta.getReallocFn === void 0) {
        copyElemMeta.getReallocFn = args.getReallocFn;
      }
      if (this.hasPendingEvent()) {
        const event = this.getPendingEvent();
        if (event.code !== eventCode || event.payload0 !== this.waitableIdx()) {
          throw new Error("invalid pending event during stream operation");
        }
        if (this.isWritable() && this.isPeerDropped()) {
          this.setCopyState(StreamEnd.CopyState.DONE);
          return event.payload1 & ~15 | StreamEnd.CopyResult.DROPPED;
        }
        return event.payload1;
      }
      if (this.isDropped() || this.isPeerDropped()) {
        if (this.#pendingBufferMeta?.onCopyDoneFn) {
          const f = this.#pendingBufferMeta.onCopyDoneFn;
          this.#pendingBufferMeta.onCopyDoneFn = null;
          f(StreamEnd.CopyResult.DROPPED);
        }
        this.setCopyState(StreamEnd.CopyState.DONE);
        return StreamEnd.CopyResult.DROPPED;
      }
      const { buffer, onCopyFn, onCopyDoneFn } = this.setupCopy({
        memory,
        eventCode,
        componentIdx: componentIdx2,
        ptr,
        count: count2,
        buffer: args.buffer,
        bufferID: args.bufferID,
        initial,
        skipStateCheck,
        elemMeta: copyElemMeta
      });
      const injectHostWrite = this.isReadable() && !!this.#hostInjectFn;
      this._read({
        buffer,
        onCopyFn,
        onCopyDoneFn,
        componentIdx: componentIdx2,
        rejectLength,
        dropAfterCopy
      });
      let injectedWritePromise;
      if (injectHostWrite) {
        injectedWritePromise = this.#hostInjectFn({ count: count2 });
      }
      const finishCopy = () => {
        const event = this.getPendingEvent();
        if (!event) {
          throw new Error("unexpectedly missing pending event");
        }
        if (event.code === void 0 || event.payload0 === void 0 || event.payload1 === void 0) {
          throw new Error("unexpectedly malformed event");
        }
        const { code, payload0: index, payload1: payload } = event;
        const waitableIdx = this.getWaitable().idx();
        if (code !== eventCode || index !== waitableIdx || payload === ASYNC_BLOCKED_CODE) {
          const errMsg = "invalid event code/event during stream operation";
          _debugLog(errMsg, {
            event,
            payload,
            payloadIsBlockedConst: payload === ASYNC_BLOCKED_CODE,
            code,
            eventCode,
            codeDoesNotMatchEventCode: code !== eventCode,
            index,
            internalEndIdx: waitableIdx,
            indexDoesNotMatch: index !== waitableIdx
          });
          throw new Error(errMsg);
        }
        if (event.rejectedLength !== void 0) {
          this.#rejectedLength = event.rejectedLength;
        }
        if (this.isWritable() && this.isPeerDropped()) {
          this.setCopyState(StreamEnd.CopyState.DONE);
          return payload & ~15 | StreamEnd.CopyResult.DROPPED;
        }
        return payload;
      };
      if (!this.hasPendingEvent()) {
        if (isAsync) {
          this.setCopyState(StreamEnd.CopyState.ASYNC_COPYING);
          _debugLog("[StreamEnd#copy()] blocked", { componentIdx: componentIdx2, eventCode, self: this });
          if (injectedWritePromise) {
            injectedWritePromise.then(
              (cleanupFn) => cleanupFn(),
              (err) => this.setPendingEvent(() => {
                throw err;
              })
            );
          }
          return ASYNC_BLOCKED_CODE;
        } else {
          this.setCopyState(StreamEnd.CopyState.SYNC_COPYING);
          const taskMeta = getCurrentTask(componentIdx2);
          if (!taskMeta) {
            throw new Error(`missing task meta for component idx [${componentIdx2}]`);
          }
          const task = taskMeta.task;
          if (!task) {
            throw new Error("missing task task from task meta");
          }
          const streamEnd = this;
          return task.suspendUntil({
            readyFn: () => streamEnd.hasPendingEvent()
          }).then(async () => {
            if (deferSyncFinish) {
              await Promise.resolve();
            }
            if (!injectedWritePromise) {
              return finishCopy();
            }
            return injectedWritePromise.then((cleanupFn) => {
              cleanupFn();
              return finishCopy();
            });
          });
        }
      }
      if (!injectedWritePromise) {
        return finishCopy();
      }
      if (isAsync) {
        injectedWritePromise.then(
          (cleanupFn) => cleanupFn(),
          (err) => this.setPendingEvent(() => {
            throw err;
          })
        );
        return finishCopy();
      }
      return injectedWritePromise.then((cleanupFn) => {
        cleanupFn();
        return finishCopy();
      });
    }
    setPendingBufferMeta(args) {
      const { componentIdx: componentIdx2, buffer, onCopyFn, onCopyDoneFn, rejectLength, dropAfterCopy } = args;
      this.#pendingBufferMeta.componentIdx = componentIdx2;
      this.#pendingBufferMeta.buffer = buffer;
      this.#pendingBufferMeta.onCopyFn = onCopyFn;
      this.#pendingBufferMeta.onCopyDoneFn = onCopyDoneFn;
      this.#pendingBufferMeta.rejectLength = rejectLength;
      this.#pendingBufferMeta.dropAfterCopy = dropAfterCopy;
    }
    resetPendingBufferMeta() {
      this.setPendingBufferMeta({ componentIdx: null, buffer: null, onCopyFn: null, onCopyDoneFn: null, rejectLength: void 0, dropAfterCopy: false });
    }
    getPendingBufferMeta() {
      return this.#pendingBufferMeta;
    }
    hasPendingBuffer() {
      return !!this.#pendingBufferMeta?.buffer;
    }
    resetAndNotifyPending(result) {
      const f = this.#pendingBufferMeta.onCopyDoneFn;
      this.resetPendingBufferMeta();
      if (f) {
        f(result);
      }
    }
    cancel() {
      _debugLog("[StreamEnd#cancel()]");
      const completeCancel = () => {
        if (this.isDropped()) {
          return;
        }
        if (this.hasPendingEvent()) {
          return;
        }
        if (this.#hostCancelFn?.()) {
          return;
        }
        this.resetAndNotifyPending(StreamEnd.CopyResult.CANCELLED);
      };
      if (this.#hostInjectFn) {
        _trackHostOperation(() => new Promise((resolve2) => {
          setTimeout(() => {
            try {
              completeCancel();
            } finally {
              resolve2();
            }
          }, 0);
        }));
      } else {
        completeCancel();
      }
    }
    drop(opts = {}) {
      _debugLog("[StreamEnd#drop()]");
      if (this.isDropped()) {
        return;
      }
      const hostDropFn = this.#hostDropFn;
      this.#hostDropFn = null;
      super.drop(opts);
      if (hostDropFn) {
        hostDropFn();
      }
      if (this.#pendingBufferMeta) {
        this.resetAndNotifyPending(StreamEnd.CopyResult.DROPPED);
      }
    }
  }
  class StreamWritableEnd extends StreamEnd {
    #copying = false;
    #done = false;
    #elemMeta = null;
    // held by both write and read ends
    #pendingBufferMeta = null;
    // table index that the stream is in (can change after a stream transfer)
    #streamTableIdx;
    // handle (index) inside the given table (can change after a stream transfer)
    #handle;
    // internal stream (which has both ends) rep
    #globalStreamMapRep;
    // only populated for lowered (read) stream ends
    #hostInjectFn;
    #hostDropFn;
    #hostCancelFn;
    // only populated for the write side of a lowered read stream end
    #isHostOwned;
    #result = null;
    #sourceRebufferFn = null;
    #endOfStream = false;
    #rejectedLength = null;
    constructor(args) {
      _debugLog("[StreamWritableEnd#constructor()] args", args);
      super(args);
      if (!args.elemMeta) {
        throw new Error("missing/invalid element meta");
      }
      this.#elemMeta = args.elemMeta;
      if (!args.pendingBufferMeta) {
        throw new Error("missing/invalid shared pending buffer meta");
      }
      this.#pendingBufferMeta = args.pendingBufferMeta;
      if (args.tableIdx === void 0) {
        throw new Error("missing index for stream table idx");
      }
      this.#streamTableIdx = args.tableIdx;
      this.#hostInjectFn = args.hostInjectFn;
      this.#isHostOwned = args.hostOwned;
    }
    streamTableIdx() {
      return this.#streamTableIdx;
    }
    setStreamTableIdx(idx) {
      this.#streamTableIdx = idx;
    }
    handle() {
      return this.#handle;
    }
    setHandle(h) {
      this.#handle = h;
    }
    globalStreamMapRep() {
      return this.#globalStreamMapRep;
    }
    setGlobalStreamMapRep(rep2) {
      this.#globalStreamMapRep = rep2;
    }
    waitableIdx() {
      return this.getWaitable().idx();
    }
    setWaitableIdx(idx) {
      const w = this.getWaitable();
      w.setIdx(idx);
      w.setTarget(`waitable for write end (waitable [${idx}])`);
    }
    setHostInjectFn(f) {
      if (this.#hostInjectFn) {
        throw new Error("host injection fn is already set");
      }
      this.#hostInjectFn = f;
    }
    setHostDropFn(f) {
      if (this.#hostDropFn) {
        throw new Error("host drop fn is already set");
      }
      this.#hostDropFn = f;
    }
    setHostCancelFn(f) {
      this.#hostCancelFn = f;
    }
    hasHostInject() {
      return !!this.#hostInjectFn;
    }
    setSourceRebufferFn(f) {
      this.#sourceRebufferFn = f;
    }
    getElemMeta() {
      return { ...this.#elemMeta };
    }
    isReadable() {
      return false;
    }
    isWritable() {
      return true;
    }
    isDoneState() {
      return this.getCopyState() === StreamEnd.CopyState.DONE;
    }
    isCancelledState() {
      return this.getCopyState() === StreamEnd.CopyState.CANCELLED;
    }
    isIdleState() {
      return this.getCopyState() === StreamEnd.CopyState.IDLE;
    }
    async write(v) {
      _debugLog("[StreamWritableEnd#write()] args", { v });
      let data;
      if (this.#elemMeta.isNumeric) {
        if (v instanceof ArrayBuffer) {
          v = new Uint8Array(v);
        }
        data = Array.isArray(v) || ArrayBuffer.isView(v) && typeof v.length === "number" ? Array.from(v) : [v];
      } else {
        data = [v];
      }
      return this.writeMany(data);
    }
    async writeMany(values, opts = {}) {
      _debugLog("[StreamWritableEnd#writeMany()] args", { values });
      if (!Array.isArray(values)) {
        throw new TypeError("writeMany values must be an array");
      }
      let newResult = promiseWithResolvers();
      if (this.#result && !this.#isHostOwned) {
        try {
          const p = this.#result.promise;
          this.#result = newResult;
          await p;
        } catch (err) {
          _debugLog("[StreamWritableEnd#writeMany()] error waiting for previous write", err);
        }
      } else {
        this.#result = newResult;
      }
      const { promise: promise2, resolve: resolve2, reject: reject2 } = newResult;
      const data = values;
      const count2 = data.length;
      if (this.#elemMeta.stringEncoding === void 0) {
        this.#elemMeta.string = "utf8";
      }
      try {
        const { id: bufferID, buffer } = BUFFER_MGR.createBuffer({
          componentIdx: -1,
          count: count2,
          isReadable: true,
          // we need to read from this buffer later
          isWritable: false,
          elemMeta: this.#elemMeta,
          data
        });
        buffer.setTarget(`host stream write buffer (id [${bufferID}], count [${count2}], data len [${data.length}])`);
        let packedResult;
        const copyPromise = this.copy({
          isAsync: true,
          count: count2,
          bufferID,
          buffer,
          eventCode: ASYNC_EVENT_CODE.STREAM_WRITE,
          componentIdx: -1,
          dropAfterCopy: opts.dropAfterCopy === true
        });
        if (this.#isHostOwned && this.hasPendingEvent()) {
          copyPromise.catch((err) => reject2(err));
          this.#result = null;
          resolve2();
          return await promise2;
        }
        packedResult = await copyPromise;
        if (packedResult === ASYNC_BLOCKED_CODE && !this.#isHostOwned) {
          await new Promise((resolve3) => {
            let waitInterval = setInterval(async () => {
              if (!this.hasPendingEvent()) {
                return;
              }
              clearInterval(waitInterval);
              resolve3();
            });
          });
          if (!this.hasPendingEvent()) {
            throw new Error("missing pending event after blocked stream write");
          }
          const event = this.getPendingEvent();
          if (!event) {
            throw new Error("missing pending event after blocked stream write");
          }
          const { code, payload0: index, payload1: payload } = event;
          if (code !== ASYNC_EVENT_CODE.STREAM_WRITE) {
            throw new Error(`mismatched event code [${code}] for host stream write`);
          }
          if (index !== this.waitableIdx()) {
            throw new Error("invalid stream end index");
          }
          packedResult = payload;
          const copied = packedResult >> 4;
          if (copied === 0 && this.isDoneState()) {
            reject2(new Error("read end dropped during write"));
          }
          if (packedResult === ASYNC_BLOCKED_CODE) {
            throw new Error("unexpected double block during write");
          }
        }
        this.#result = null;
        resolve2();
      } catch (err) {
        _debugLog("[StreamWritableEnd#write()] error", err);
        reject2(err);
      }
      return await promise2;
    }
    _write(args) {
      const { buffer, onCopyFn, onCopyDoneFn, componentIdx: componentIdx2, dropAfterCopy } = args;
      if (!buffer) {
        throw new TypeError("missing/invalid buffer");
      }
      if (!onCopyFn) {
        throw new TypeError("missing/invalid onCopy handler");
      }
      if (!onCopyDoneFn) {
        throw new TypeError("missing/invalid onCopyDone handler");
      }
      if (this.isDropped()) {
        onCopyDoneFn(StreamEnd.CopyResult.DROPPED);
        return;
      }
      if (!this.#pendingBufferMeta.buffer) {
        if (this.#sourceRebufferFn && buffer.isHostOwned()) {
          const remaining = buffer.remaining();
          if (remaining > 0) {
            this.#sourceRebufferFn(buffer.read(remaining));
          }
          onCopyDoneFn(StreamEnd.CopyResult.COMPLETED);
          return;
        }
        this.setPendingBufferMeta({ componentIdx: componentIdx2, buffer, onCopyFn, onCopyDoneFn, dropAfterCopy });
        return;
      }
      const pendingElemMeta = this.#pendingBufferMeta.buffer.getElemMeta();
      const newBufferElemMeta = buffer.getElemMeta();
      if (pendingElemMeta.payloadTypeName !== newBufferElemMeta.payloadTypeName) {
        throw new WebAssemblyRuntimeError("stream end type does not match internal buffer");
      }
      const pendingElemIsNoneOrNumeric = pendingElemMeta.isNone || pendingElemMeta.isNumeric;
      if (this.#pendingBufferMeta.componentIdx === buffer.componentIdx() && buffer.componentIdx() !== -1 && !pendingElemIsNoneOrNumeric) {
        throw new WebAssemblyRuntimeError("cannot read from and write to intra-component future/stream with non-numeric payload");
      }
      if (buffer.capacity === 0 && this.#pendingBufferMeta.buffer.capacity === 0) {
        onCopyDoneFn(StreamEnd.CopyResult.COMPLETED);
        return;
      }
      if (this.#pendingBufferMeta.buffer.remaining() === 0) {
        this.resetAndNotifyPending(StreamEnd.CopyResult.COMPLETED);
        this.setPendingBufferMeta({ componentIdx: componentIdx2, buffer, onCopyFn, onCopyDoneFn, dropAfterCopy });
        return;
      }
      const shouldDropAfterCopy = dropAfterCopy || this.#pendingBufferMeta.dropAfterCopy;
      let transferred = false;
      if (buffer.remaining() > 0) {
        const rejectLength = this.#pendingBufferMeta.rejectLength;
        if (rejectLength !== void 0 && buffer.remaining() > rejectLength) {
          const pendingOnCopyDoneFn = this.#pendingBufferMeta.onCopyDoneFn;
          this.resetPendingBufferMeta();
          pendingOnCopyDoneFn(StreamEnd.CopyResult.DROPPED, buffer.remaining());
          onCopyDoneFn(StreamEnd.CopyResult.DROPPED);
          return;
        }
        const numElements = Math.min(buffer.remaining(), this.#pendingBufferMeta.buffer.remaining());
        const transferResources = buffer.componentIdx() !== -1 && this.#pendingBufferMeta.buffer.componentIdx() !== -1;
        this.#pendingBufferMeta.buffer.write(
          buffer.read(numElements, { transferResources }),
          { transferResources }
        );
        this.#pendingBufferMeta.onCopyFn(
          () => this.resetPendingBufferMeta(),
          shouldDropAfterCopy ? StreamEnd.CopyResult.DROPPED : StreamEnd.CopyResult.COMPLETED
        );
        transferred = true;
      }
      onCopyDoneFn(
        shouldDropAfterCopy ? StreamEnd.CopyResult.DROPPED : StreamEnd.CopyResult.COMPLETED
      );
    }
    setupCopy(args) {
      const {
        memory,
        ptr,
        count: count2,
        eventCode,
        componentIdx: componentIdx2,
        skipStateCheck
      } = args;
      if (eventCode === void 0) {
        throw new Error("missing/invalid event code");
      }
      let buffer = args.buffer;
      let bufferID = args.bufferID;
      if (!skipStateCheck) {
        if (this.isCopying()) {
          throw new WebAssemblyRuntimeError("cannot have concurrent operations active on a future/stream");
        }
        if (this.getCopyState() !== StreamEnd.CopyState.IDLE) {
          throw new Error(`stream copy state is not idle`);
        }
      }
      const elemMeta = args.elemMeta ?? this.getElemMeta();
      if (elemMeta.isBorrowed) {
        throw new Error("borrowed types cannot be sent over streams");
      }
      if (!buffer) {
        const newBufferMeta = BUFFER_MGR.createBuffer({
          componentIdx: componentIdx2,
          memory,
          start: ptr,
          count: count2,
          // If creating a buffer for a write operation, the buffer we are encapsulating
          // is a *readable* buffer from the view of the component (as it has written to that buffer data that)
          // should be sent out
          isReadable: this.isWritable(),
          // If creating a buffer for a read operation, the buffer we are encapsulating
          // is a *writable* buffer from the view of the component (as it has prepared space to receive data)
          isWritable: this.isReadable(),
          elemMeta
        });
        bufferID = newBufferMeta.id;
        buffer = newBufferMeta.buffer;
        buffer.setTarget(`component [${componentIdx2}] StreamWritableEnd buffer (id [${bufferID}], count [${count2}], eventCode [${eventCode}])`);
      }
      const streamEnd = this;
      const processFn = (result, reclaimBufferFn, rejectedLength) => {
        if (reclaimBufferFn) {
          reclaimBufferFn();
        }
        if (result === StreamEnd.CopyResult.COMPLETED && streamEnd.getCopyState() === StreamEnd.CopyState.CANCELLING_COPY && !streamEnd.hasHostInject()) {
          result = StreamEnd.CopyResult.CANCELLED;
        }
        if (result === StreamEnd.CopyResult.DROPPED) {
          streamEnd.setCopyState(StreamEnd.CopyState.DONE);
        } else {
          streamEnd.setCopyState(StreamEnd.CopyState.IDLE);
        }
        if (result < 0 || result >= 16) {
          throw new Error(`unsupported stream copy result [${result}]`);
        }
        if (buffer.processed >= ManagedBuffer.MAX_LENGTH) {
          throw new Error(`processed count [${buf.length}] greater than max length`);
        }
        if (buffer.length > 2 ** 28) {
          throw new Error("buffer uses reserved space");
        }
        const packedResult = Number(buffer.processed) << 4 | result;
        const event = { code: eventCode, payload0: streamEnd.waitableIdx(), payload1: packedResult };
        if (rejectedLength !== void 0) {
          event.rejectedLength = rejectedLength;
        }
        return event;
      };
      const onCopyFn = (reclaimBufferFn, result = StreamEnd.CopyResult.COMPLETED) => {
        streamEnd.setPendingEvent(() => {
          return processFn(result, reclaimBufferFn);
        });
      };
      const onCopyDoneFn = (result, rejectedLength) => {
        streamEnd.setPendingEvent(() => {
          return processFn(result, void 0, rejectedLength);
        });
      };
      return { bufferID, buffer, onCopyFn, onCopyDoneFn };
    }
    copy(args) {
      const {
        isAsync,
        memory,
        componentIdx: componentIdx2,
        ptr,
        count: count2,
        eventCode,
        initial,
        skipStateCheck,
        stringEncoding,
        reallocFn,
        rejectLength,
        elemMeta,
        dropAfterCopy,
        deferSyncFinish
      } = args;
      if (eventCode === void 0) {
        throw new TypeError("missing/invalid event code");
      }
      const copyElemMeta = elemMeta ? { ...elemMeta, payloadTypeName: this.#elemMeta.payloadTypeName } : this.#elemMeta;
      if (copyElemMeta.stringEncoding === void 0 && stringEncoding) {
        copyElemMeta.stringEncoding = stringEncoding;
      }
      if (copyElemMeta.stringEncoding && stringEncoding && copyElemMeta.stringEncoding !== stringEncoding) {
        throw new Error(`inconsistent string encoding (previously [${copyElemMeta.stringEncoding}], now [${stringEncoding}])`);
      }
      if (args.getReallocFn && copyElemMeta.getReallocFn === void 0) {
        copyElemMeta.getReallocFn = args.getReallocFn;
      }
      if (this.hasPendingEvent()) {
        const event = this.getPendingEvent();
        if (event.code !== eventCode || event.payload0 !== this.waitableIdx()) {
          throw new Error("invalid pending event during stream operation");
        }
        if (this.isWritable() && this.isPeerDropped()) {
          this.setCopyState(StreamEnd.CopyState.DONE);
          return event.payload1 & ~15 | StreamEnd.CopyResult.DROPPED;
        }
        return event.payload1;
      }
      if (this.isDropped() || this.isPeerDropped()) {
        if (this.#pendingBufferMeta?.onCopyDoneFn) {
          const f = this.#pendingBufferMeta.onCopyDoneFn;
          this.#pendingBufferMeta.onCopyDoneFn = null;
          f(StreamEnd.CopyResult.DROPPED);
        }
        this.setCopyState(StreamEnd.CopyState.DONE);
        return StreamEnd.CopyResult.DROPPED;
      }
      const { buffer, onCopyFn, onCopyDoneFn } = this.setupCopy({
        memory,
        eventCode,
        componentIdx: componentIdx2,
        ptr,
        count: count2,
        buffer: args.buffer,
        bufferID: args.bufferID,
        initial,
        skipStateCheck,
        elemMeta: copyElemMeta
      });
      const injectHostWrite = this.isReadable() && !!this.#hostInjectFn;
      this._write({
        buffer,
        onCopyFn,
        onCopyDoneFn,
        componentIdx: componentIdx2,
        rejectLength,
        dropAfterCopy
      });
      let injectedWritePromise;
      if (injectHostWrite) {
        injectedWritePromise = this.#hostInjectFn({ count: count2 });
      }
      const finishCopy = () => {
        const event = this.getPendingEvent();
        if (!event) {
          throw new Error("unexpectedly missing pending event");
        }
        if (event.code === void 0 || event.payload0 === void 0 || event.payload1 === void 0) {
          throw new Error("unexpectedly malformed event");
        }
        const { code, payload0: index, payload1: payload } = event;
        const waitableIdx = this.getWaitable().idx();
        if (code !== eventCode || index !== waitableIdx || payload === ASYNC_BLOCKED_CODE) {
          const errMsg = "invalid event code/event during stream operation";
          _debugLog(errMsg, {
            event,
            payload,
            payloadIsBlockedConst: payload === ASYNC_BLOCKED_CODE,
            code,
            eventCode,
            codeDoesNotMatchEventCode: code !== eventCode,
            index,
            internalEndIdx: waitableIdx,
            indexDoesNotMatch: index !== waitableIdx
          });
          throw new Error(errMsg);
        }
        if (event.rejectedLength !== void 0) {
          this.#rejectedLength = event.rejectedLength;
        }
        if (this.isWritable() && this.isPeerDropped()) {
          this.setCopyState(StreamEnd.CopyState.DONE);
          return payload & ~15 | StreamEnd.CopyResult.DROPPED;
        }
        return payload;
      };
      if (!this.hasPendingEvent()) {
        if (isAsync) {
          this.setCopyState(StreamEnd.CopyState.ASYNC_COPYING);
          _debugLog("[StreamEnd#copy()] blocked", { componentIdx: componentIdx2, eventCode, self: this });
          if (injectedWritePromise) {
            injectedWritePromise.then(
              (cleanupFn) => cleanupFn(),
              (err) => this.setPendingEvent(() => {
                throw err;
              })
            );
          }
          return ASYNC_BLOCKED_CODE;
        } else {
          this.setCopyState(StreamEnd.CopyState.SYNC_COPYING);
          const taskMeta = getCurrentTask(componentIdx2);
          if (!taskMeta) {
            throw new Error(`missing task meta for component idx [${componentIdx2}]`);
          }
          const task = taskMeta.task;
          if (!task) {
            throw new Error("missing task task from task meta");
          }
          const streamEnd = this;
          return task.suspendUntil({
            readyFn: () => streamEnd.hasPendingEvent()
          }).then(async () => {
            if (deferSyncFinish) {
              await Promise.resolve();
            }
            if (!injectedWritePromise) {
              return finishCopy();
            }
            return injectedWritePromise.then((cleanupFn) => {
              cleanupFn();
              return finishCopy();
            });
          });
        }
      }
      if (!injectedWritePromise) {
        return finishCopy();
      }
      if (isAsync) {
        injectedWritePromise.then(
          (cleanupFn) => cleanupFn(),
          (err) => this.setPendingEvent(() => {
            throw err;
          })
        );
        return finishCopy();
      }
      return injectedWritePromise.then((cleanupFn) => {
        cleanupFn();
        return finishCopy();
      });
    }
    setPendingBufferMeta(args) {
      const { componentIdx: componentIdx2, buffer, onCopyFn, onCopyDoneFn, rejectLength, dropAfterCopy } = args;
      this.#pendingBufferMeta.componentIdx = componentIdx2;
      this.#pendingBufferMeta.buffer = buffer;
      this.#pendingBufferMeta.onCopyFn = onCopyFn;
      this.#pendingBufferMeta.onCopyDoneFn = onCopyDoneFn;
      this.#pendingBufferMeta.rejectLength = rejectLength;
      this.#pendingBufferMeta.dropAfterCopy = dropAfterCopy;
    }
    resetPendingBufferMeta() {
      this.setPendingBufferMeta({ componentIdx: null, buffer: null, onCopyFn: null, onCopyDoneFn: null, rejectLength: void 0, dropAfterCopy: false });
    }
    getPendingBufferMeta() {
      return this.#pendingBufferMeta;
    }
    hasPendingBuffer() {
      return !!this.#pendingBufferMeta?.buffer;
    }
    resetAndNotifyPending(result) {
      const f = this.#pendingBufferMeta.onCopyDoneFn;
      this.resetPendingBufferMeta();
      if (f) {
        f(result);
      }
    }
    cancel() {
      _debugLog("[StreamEnd#cancel()]");
      const completeCancel = () => {
        if (this.isDropped()) {
          return;
        }
        if (this.hasPendingEvent()) {
          return;
        }
        if (this.#hostCancelFn?.()) {
          return;
        }
        this.resetAndNotifyPending(StreamEnd.CopyResult.CANCELLED);
      };
      if (this.#hostInjectFn) {
        _trackHostOperation(() => new Promise((resolve2) => {
          setTimeout(() => {
            try {
              completeCancel();
            } finally {
              resolve2();
            }
          }, 0);
        }));
      } else {
        completeCancel();
      }
    }
    drop(opts = {}) {
      _debugLog("[StreamEnd#drop()]");
      if (this.isDropped()) {
        return;
      }
      const hostDropFn = this.#hostDropFn;
      this.#hostDropFn = null;
      super.drop(opts);
      if (hostDropFn) {
        hostDropFn();
      }
      if (this.#pendingBufferMeta) {
        this.resetAndNotifyPending(StreamEnd.CopyResult.DROPPED);
      }
    }
  }
  class InternalStream {
    #pendingBufferMeta = {};
    // shared between read/write ends
    #elemMeta;
    #globalStreamMapRep;
    #readEnd;
    #writeEnd;
    constructor(args) {
      _debugLog("[InternalStream#constructor()] args", args);
      if (!args.elemMeta) {
        throw new Error("missing/invalid stream element metadata");
      }
      if (args.tableIdx === void 0) {
        throw new Error("missing/invalid stream table idx");
      }
      if (!args.readWaitable) {
        throw new Error("missing/invalid read waitable");
      }
      if (!args.writeWaitable) {
        throw new Error("missing/invalid write waitable");
      }
      const { tableIdx: tableIdx2, elemMeta, readWaitable, writeWaitable } = args;
      this.#elemMeta = elemMeta;
      this.#readEnd = new StreamReadableEnd({
        tableIdx: tableIdx2,
        elemMeta: this.#elemMeta,
        pendingBufferMeta: this.#pendingBufferMeta,
        target: "stream read end (@ init)",
        waitable: readWaitable,
        // Only in-component read-ends need the host inject fn if provided,
        // as that function will *inject* a write when a read is performed
        // from inside the guest.
        hostInjectFn: args.hostInjectFn,
        isPeerDroppedFn: () => this.#writeEnd?.isDropped() ?? false,
        notifyPeerDroppedFn: () => this.#writeEnd?.notifyDropped()
      });
      this.#writeEnd = new StreamWritableEnd({
        tableIdx: tableIdx2,
        elemMeta: this.#elemMeta,
        pendingBufferMeta: this.#pendingBufferMeta,
        target: "stream write end (@ init)",
        waitable: writeWaitable,
        hostOwned: true,
        isPeerDroppedFn: () => this.#readEnd.isDropped(),
        notifyPeerDroppedFn: () => this.#readEnd.notifyDropped()
      });
    }
    elemMeta() {
      return this.#elemMeta;
    }
    globalStreamMapRep() {
      return this.#globalStreamMapRep;
    }
    setGlobalStreamMapRep(rep2) {
      this.#globalStreamMapRep = rep2;
      this.#readEnd.setGlobalStreamMapRep(rep2);
      this.#writeEnd.setGlobalStreamMapRep(rep2);
    }
    readEnd() {
      return this.#readEnd;
    }
    writeEnd() {
      return this.#writeEnd;
    }
  }
  function createStream(cstate, args) {
    _debugLog("[createStream()] args", args);
    const { tableIdx: tableIdx2, elemMeta, hostInjectFn } = args;
    if (tableIdx2 === void 0) {
      throw new Error("missing table idx while adding stream");
    }
    if (elemMeta === void 0) {
      throw new Error("missing element metadata while adding stream");
    }
    const { table: localStreamTable, componentIdx: componentIdx2 } = STREAM_TABLES[tableIdx2];
    if (!localStreamTable) {
      throw new Error(`missing global stream table lookup for table [${tableIdx2}] while creating stream`);
    }
    if (componentIdx2 !== cstate.componentIdx()) {
      throw new Error("component idx mismatch while creating stream");
    }
    const readWaitable = cstate.createWaitable();
    const writeWaitable = cstate.createWaitable();
    const stream = new InternalStream({
      tableIdx: tableIdx2,
      elemMeta,
      readWaitable,
      writeWaitable,
      hostInjectFn
    });
    stream.setGlobalStreamMapRep(STREAMS.insert(stream));
    const readEnd = stream.readEnd();
    readEnd.setWaitableIdx(cstate.handles.insert(readEnd));
    readEnd.setHandle(localStreamTable.insert(readEnd));
    if (readEnd.streamTableIdx() !== tableIdx2) {
      throw new Error("unexpectedly mismatched stream table");
    }
    const readEndWaitableIdx = readEnd.waitableIdx();
    const readEndHandle = readEnd.handle();
    readWaitable.setTarget(`waitable for read end (waitable [${readEndWaitableIdx}])`);
    readEnd.setTarget(`stream read end (waitable [${readEndWaitableIdx}])`);
    const writeEnd = stream.writeEnd();
    writeEnd.setWaitableIdx(cstate.handles.insert(writeEnd));
    writeEnd.setHandle(localStreamTable.insert(writeEnd));
    if (writeEnd.streamTableIdx() !== tableIdx2) {
      throw new Error("unexpectedly mismatched stream table");
    }
    const writeEndWaitableIdx = writeEnd.waitableIdx();
    const writeEndHandle = writeEnd.handle();
    writeWaitable.setTarget(`waitable for stream write end (waitable [${writeEndWaitableIdx}])`);
    writeEnd.setTarget(`stream write end (waitable [${writeEndWaitableIdx}])`);
    return {
      writeEnd,
      writeEndWaitableIdx,
      writeEndHandle,
      readEndWaitableIdx,
      readEndHandle,
      readEnd
    };
  }
  const symbolIterator = Symbol.iterator;
  if (!ReadableStream) {
    throw new Error("builtin stream class [ReadableStream] is not available");
  }
  const _PlatformReadableStream = ReadableStream;
  function _isStreamLowerableObject(obj) {
    if (typeof obj !== "object") {
      return false;
    }
    return obj instanceof Stream || symbolAsyncIterator in obj || symbolIterator in obj || obj instanceof _PlatformReadableStream;
  }
  class PendingValueQueue {
    #readFn;
    #elemMeta;
    #done = false;
    #sourceReadPromise = null;
    #chunks = [];
    #offset = 0;
    #length = 0;
    constructor(readFn, elemMeta) {
      this.#readFn = readFn;
      this.#elemMeta = elemMeta;
    }
    get length() {
      return this.#length;
    }
    get done() {
      return this.#done;
    }
    get sourceIsSync() {
      return !!this.#readFn.sourceIsSync;
    }
    push(source) {
      if (source.length === 0) {
        return 0;
      }
      this.#chunks.push(source);
      this.#length += source.length;
      return source.length;
    }
    appendReadValue(value) {
      if (value === void 0) {
        return 0;
      }
      if (this.#elemMeta.isNumeric) {
        if (value instanceof ArrayBuffer) {
          value = new Uint8Array(value);
        }
        if (Array.isArray(value) || ArrayBuffer.isView(value) && typeof value.length === "number") {
          return this.push(value);
        }
      }
      return this.push([value]);
    }
    async readSource() {
      if (!this.#sourceReadPromise) {
        this.#sourceReadPromise = (async () => {
          const res = await _trackHostOperation(() => this.#readFn());
          const appended = this.appendReadValue(res.value);
          this.#done = res.done;
          return appended;
        })().finally(() => {
          this.#sourceReadPromise = null;
        });
      }
      return this.#sourceReadPromise;
    }
    prepend(source) {
      if (source.length === 0) {
        return;
      }
      if (this.#offset !== 0 && this.#chunks.length > 0) {
        this.#chunks[0] = this.#chunks[0].slice(this.#offset);
        this.#offset = 0;
      }
      this.#chunks.unshift(source);
      this.#length += source.length;
    }
    drainInto(target, maxCount) {
      let transferred = 0;
      let remaining = Math.min(maxCount, this.#length);
      while (remaining > 0) {
        const chunk = this.#chunks[0];
        const transfer = Math.min(remaining, chunk.length - this.#offset);
        for (let i = 0; i < transfer; i++) {
          target.push(chunk[this.#offset + i]);
        }
        this.#offset += transfer;
        this.#length -= transfer;
        transferred += transfer;
        remaining -= transfer;
        if (this.#offset === chunk.length) {
          this.#chunks.shift();
          this.#offset = 0;
        }
      }
      return transferred;
    }
  }
  function _genStreamHostInjectFn(genArgs) {
    const { readFn, hostWriteEnd, readEnd } = genArgs;
    if (!readEnd) {
      throw new TypeError("missing read end");
    }
    const doNothingFn = () => {
    };
    const resetWriteEndToIdleFn = () => {
      if (hostWriteEnd.hasPendingEvent()) {
        hostWriteEnd.getPendingEvent();
      }
    };
    const elemMeta = hostWriteEnd.getElemMeta();
    const pendingValues = new PendingValueQueue(readFn, elemMeta);
    hostWriteEnd.setSourceRebufferFn?.((items) => pendingValues.prepend(items));
    return async function generatedStreamHostInject(args) {
      let { count: count2 } = args;
      if (count2 < 0) {
        throw new Error("invalid count");
      }
      if (readEnd.hasPendingEvent()) {
        return resetWriteEndToIdleFn;
      }
      if (hostWriteEnd.isDoneState()) {
        return doNothingFn;
      }
      const values = [];
      const hasPendingReadBuffer = () => !!readEnd.getPendingBufferMeta?.().buffer;
      const drainPendingValues = () => {
        count2 -= pendingValues.drainInto(values, count2);
      };
      const writeValues = async (writeValues2, dropAfterCopy = false) => {
        resetWriteEndToIdleFn();
        const writePromise = hostWriteEnd.writeMany(writeValues2, { dropAfterCopy });
        if (hostWriteEnd.hasPendingEvent()) {
          void writePromise.catch(() => {
          });
        } else {
          await writePromise;
        }
        resetWriteEndToIdleFn();
      };
      const bail = () => {
        pendingValues.prepend(values);
        return doNothingFn;
      };
      readEnd.setHostCancelFn?.(() => {
        const buffer = readEnd.getPendingBufferMeta?.().buffer;
        if (!buffer || pendingValues.length === 0) {
          return false;
        }
        const cancelValues = [];
        pendingValues.drainInto(cancelValues, buffer.remaining());
        if (cancelValues.length === 0) {
          return false;
        }
        resetWriteEndToIdleFn();
        const writePromise = hostWriteEnd.writeMany(cancelValues);
        if (!hostWriteEnd.hasPendingEvent()) {
          pendingValues.prepend(cancelValues);
          return false;
        }
        void writePromise.catch(() => {
        });
        resetWriteEndToIdleFn();
        return true;
      });
      if (!hasPendingReadBuffer()) {
        return doNothingFn;
      }
      if (count2 === 0) {
        if (pendingValues.length === 0 && !pendingValues.done) {
          await pendingValues.readSource();
          if (readEnd.hasPendingEvent() || !hasPendingReadBuffer()) {
            return doNothingFn;
          }
        }
        if (pendingValues.length > 0) {
          readEnd.resetAndNotifyPending(readEnd.constructor.CopyResult.COMPLETED);
        } else if (pendingValues.done) {
          hostWriteEnd.getPendingEvent();
          hostWriteEnd.drop();
        }
        return doNothingFn;
      }
      drainPendingValues();
      while (count2 > 0 && !pendingValues.done) {
        const appended = await pendingValues.readSource();
        if (readEnd.hasPendingEvent()) {
          return bail();
        }
        if (!hasPendingReadBuffer()) {
          return bail();
        }
        drainPendingValues();
        if (values.length > 0 && !pendingValues.sourceIsSync) {
          break;
        }
        if (appended === 0 && !pendingValues.done) {
          count2 -= 1;
        }
        if (pendingValues.done) {
          break;
        }
      }
      if (pendingValues.done && values.length === 0 && pendingValues.length > 0 && hasPendingReadBuffer()) {
        drainPendingValues();
      }
      if (pendingValues.done && values.length === 0) {
        hostWriteEnd.getPendingEvent();
        hostWriteEnd.drop();
        return doNothingFn;
      }
      if (!hasPendingReadBuffer()) {
        return bail();
      }
      await writeValues(values, pendingValues.done);
      return doNothingFn;
    };
  }
  function _genReadFnFromLowerableStream(stream) {
    if (!_isStreamLowerableObject(stream)) {
      throw new Error("cannot generate read fn: object is not a stream lowerable object");
    }
    let readFn;
    if (symbolAsyncIterator in stream) {
      let asyncIterator = stream[symbolAsyncIterator]();
      readFn = () => asyncIterator.next();
      readFn.drop = (reason) => asyncIterator.return ? _disposeHostValue(asyncIterator, () => asyncIterator.return(reason)) : _disposeHostValue(stream);
    } else if (symbolIterator in stream) {
      let iterator = stream[symbolIterator]();
      readFn = async () => iterator.next();
      readFn.drop = (reason) => iterator.return ? _disposeHostValue(iterator, () => iterator.return(reason)) : _disposeHostValue(stream);
      readFn.sourceIsSync = true;
    } else if (stream instanceof _PlatformReadableStream) {
      const lockedReader = stream.getReader();
      readFn = () => lockedReader.read();
      readFn.drop = (reason) => _disposeHostValue(
        lockedReader,
        () => lockedReader.cancel(reason).finally(() => lockedReader.releaseLock())
      );
    } else {
      throw new Error("invalid stream object, cannot generate read fn");
    }
    return readFn;
  }
  function _lowerFlatStream(meta) {
    const {
      componentIdx: componentIdx2,
      streamTableIdx,
      elemMeta
    } = meta;
    return function _lowerFlatStreamInner(ctx) {
      _debugLog("[_lowerFlatStream()] args", { ctx });
      const stream = ctx.vals[0];
      if (!stream) {
        throw new Error("missing external stream value");
      }
      let globalRep;
      let waitableIdx;
      if (stream instanceof Stream) {
        globalRep = stream[symbolRscRep];
        const internalStream = STREAMS.get(globalRep);
        if (!internalStream || !(internalStream instanceof InternalStream)) {
          throw new Error(`failed to find internal stream with rep [${globalRep}]`);
        }
        waitableIdx = internalStream.readEnd().waitableIdx();
      } else if (_isStreamLowerableObject(stream)) {
        globalRep = stream[symbolRscRep];
        if (globalRep) {
          const hostStream = STREAMS.get(globalRep);
          if (!hostStream) {
            throw new Error(`missing host stream with global rep [${globalRep}]`);
          }
          waitableIdx = hostStream.getStreamEndWaitableIdx();
        } else {
          const cstate = getOrCreateAsyncState(componentIdx2);
          if (!cstate) {
            throw new Error(`missing async state for component [${componentIdx2}]`);
          }
          const { writeEnd, readEnd } = createStream(cstate, {
            tableIdx: streamTableIdx,
            elemMeta
          });
          const readFn = _genReadFnFromLowerableStream(stream);
          const hostInjectFn = _genStreamHostInjectFn({
            readFn,
            hostWriteEnd: writeEnd,
            readEnd
          });
          readEnd.setHostInjectFn(hostInjectFn);
          readEnd.setHostDropFn(readFn.drop);
          waitableIdx = readEnd.waitableIdx();
        }
      } else {
        throw new Error("object does not conform to supported stream interfaces");
      }
      if (ctx.storagePtr) {
        ctx.vals[0] = waitableIdx;
        _lowerFlatU32(ctx);
      }
      return waitableIdx;
    };
  }
  function deleteStreamEnd(args) {
    _debugLog("[deleteStreamEnd()] args", args);
    const { tableIdx: tableIdx2, streamEndWaitableIdx } = args;
    if (tableIdx2 === void 0) {
      throw new Error("missing table idx while removing stream end");
    }
    if (streamEndWaitableIdx === void 0) {
      throw new Error("missing stream idx while removing stream end");
    }
    const { table, componentIdx: componentIdx2 } = STREAM_TABLES[tableIdx2];
    const cstate = getOrCreateAsyncState(componentIdx2);
    const streamEnd = cstate.handles.get(streamEndWaitableIdx);
    if (!(streamEnd instanceof StreamEnd) || streamEnd.streamTableIdx() !== tableIdx2) {
      throw new WebAssemblyRuntimeError("invalid stream end for table [" + tableIdx2 + "]");
    }
    let removed = cstate.handles.remove(streamEnd.waitableIdx());
    if (!removed) {
      throw new Error(`failed to remove stream end [${streamEndWaitableIdx}] waitable obj in component [${componentIdx2}]`);
    }
    removed = table.remove(streamEnd.handle());
    if (!removed) {
      throw new Error(`failed to remove stream end with handle [${streamEnd.handle()}] from stream table [${tableIdx2}] in component [${componentIdx2}]`);
    }
    return streamEnd;
  }
  class HostStream {
    #componentIdx;
    #streamEndWaitableIdx;
    #streamTableIdx;
    #payloadLiftFn;
    #payloadLowerFn;
    #userStream;
    #rep = null;
    constructor(args) {
      _debugLog("[HostStream#constructor()] args", args);
      if (args.componentIdx === void 0) {
        throw new TypeError("missing component idx");
      }
      this.#componentIdx = args.componentIdx;
      if (!args.payloadLiftFn) {
        throw new TypeError("missing payload lift fn");
      }
      this.#payloadLiftFn = args.payloadLiftFn;
      if (!args.payloadLowerFn) {
        throw new TypeError("missing payload lower fn");
      }
      this.#payloadLowerFn = args.payloadLowerFn;
      if (args.streamEndWaitableIdx === void 0) {
        throw new Error("missing stream idx");
      }
      if (args.streamTableIdx === void 0) {
        throw new Error("missing stream table idx");
      }
      this.#streamEndWaitableIdx = args.streamEndWaitableIdx;
      this.#streamTableIdx = args.streamTableIdx;
    }
    setRep(rep2) {
      this.#rep = rep2;
    }
    getStreamEndWaitableIdx() {
      return this.#streamEndWaitableIdx;
    }
    createUserStream() {
      if (this.#userStream) {
        return this.#userStream;
      }
      if (this.#rep === null) {
        throw new Error("unexpectedly missing rep for host stream");
      }
      const cstate = getOrCreateAsyncState(this.#componentIdx);
      if (!cstate) {
        throw new Error(`missing async state for component [${this.#componentIdx}]`);
      }
      const streamEnd = getStreamEnd({
        tableIdx: this.#streamTableIdx,
        streamEndWaitableIdx: this.#streamEndWaitableIdx
      });
      if (!streamEnd) {
        throw new Error(`missing stream [${this.#streamEndWaitableIdx}] (table [${this.#streamTableIdx}], component [${this.#componentIdx}]`);
      }
      if (streamEnd.isDoneState()) {
        throw new WebAssemblyRuntimeError("cannot lift stream after being notified that the writable end dropped");
      }
      if (streamEnd.isInSet()) {
        throw new WebAssemblyRuntimeError("cannot lift stream while it's in a waitable set");
      }
      return new Stream({
        isReadable: streamEnd.isReadable(),
        isWritable: streamEnd.isWritable(),
        globalRep: this.#rep,
        readFn: async (opts) => {
          return await streamEnd.read(opts);
        },
        writeFn: async (v) => {
          await streamEnd.write(v);
        },
        // The host may dispose while an already-completed read is
        // between event publication and its polling continuation.
        // Preserve that event for the in-flight host promise.
        dropFn: () => streamEnd.drop({ allowPendingEvent: true })
      });
    }
  }
  function streamNew(ctx) {
    _debugLog("[streamNew()] args", { ctx });
    const {
      streamTableIdx,
      callerComponentIdx,
      elemMeta
    } = ctx;
    if (callerComponentIdx === void 0) {
      throw new Error("missing caller component idx during stream.new");
    }
    const taskMeta = getCurrentTask(callerComponentIdx);
    if (!taskMeta) {
      throw new Error("missing async task metadata during stream.new");
    }
    const task = taskMeta.task;
    if (!task) {
      throw new Error("invalid/missing async task during stream.new");
    }
    if (task.componentIdx() !== callerComponentIdx) {
      throw new Error(`task component idx [${task.componentIdx()}] does not match stream new intrinsic component idx [${callerComponentIdx}]`);
    }
    const cstate = getOrCreateAsyncState(callerComponentIdx);
    if (!cstate.mayLeave) {
      throw new Error("component instance is not marked as may leave during stream.new");
    }
    const { writeEndWaitableIdx, readEndWaitableIdx, writeEndHandle, readEndHandle } = createStream(cstate, {
      tableIdx: streamTableIdx,
      elemMeta
    });
    _debugLog("[streamNew()] created stream ends", {
      writeEnd: {
        waitableIdx: writeEndWaitableIdx,
        handle: writeEndHandle
      },
      readEnd: {
        waitableIdx: readEndWaitableIdx,
        handle: readEndHandle
      },
      streamTableIdx,
      callerComponentIdx
    });
    return BigInt(writeEndWaitableIdx) << 32n | BigInt(readEndWaitableIdx);
  }
  function streamNewFromLift(ctx) {
    _debugLog("[streamNewFromLift()] args", { ctx });
    const {
      componentIdx: componentIdx2,
      streamEndWaitableIdx,
      streamTableIdx,
      payloadLiftFn,
      payloadTypeSize32,
      payloadLowerFn
    } = ctx;
    const stream = new HostStream({
      componentIdx: componentIdx2,
      streamEndWaitableIdx,
      streamTableIdx,
      payloadLiftFn,
      payloadLowerFn
    });
    const rep2 = STREAMS.insert(stream);
    stream.setRep(rep2);
    return stream.createUserStream();
  }
  function streamWrite(ctx, streamEndWaitableIdx, ptr, count2) {
    _debugLog("[streamWrite()] args", { ctx, streamEndWaitableIdx, ptr, count: count2 });
    const {
      componentIdx: componentIdx2,
      memoryIdx,
      getMemoryFn,
      reallocIdx,
      getReallocFn,
      stringEncoding,
      isAsync,
      streamTableIdx,
      elemMeta,
      syncFastOnly,
      deferSyncFinish
    } = ctx;
    if (componentIdx2 === void 0) {
      throw new TypeError("missing/invalid component idx");
    }
    if (streamTableIdx === void 0) {
      throw new TypeError("missing/invalid stream table idx");
    }
    if (streamEndWaitableIdx === void 0) {
      throw new TypeError("missing/invalid stream end idx");
    }
    ptr >>>= 0;
    count2 = Math.min(count2 >>> 0, ManagedBuffer.MAX_LENGTH);
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate.mayLeave) {
      throw new Error("component instance is not marked as may leave");
    }
    if (!CURRENT_TASK_MAY_BLOCK && !isAsync) {
      throw new WebAssemblyRuntimeError("only async tasks or otherwise blocking-allowed tasks my stream.streamWrite");
    }
    const streamEnd = getStreamEnd({ tableIdx: streamTableIdx, streamEndWaitableIdx });
    if (!streamEnd) {
      throw new WebAssemblyRuntimeError(`missing stream end [${streamEndWaitableIdx}] (table [${streamTableIdx}], component [${componentIdx2}])`);
    }
    if (!(streamEnd instanceof StreamWritableEnd)) {
      throw new WebAssemblyRuntimeError("invalid stream type, expected StreamWritableEnd");
    }
    if (streamEnd.streamTableIdx() !== streamTableIdx) {
      throw new Error(`stream end table idx [${streamEnd.streamTableIdx()}] != operation table idx [${streamTableIdx}]`);
    }
    if (streamEnd.isDoneState()) {
      const message = streamEnd.isWritable() ? "cannot write to stream after being notified that the readable end dropped" : "cannot read from stream after being notified that the writable end dropped";
      throw new WebAssemblyRuntimeError(message);
    }
    const memory = getMemoryFn?.();
    ManagedBuffer.validateGuestBuffer(memory, ptr, count2, elemMeta ?? streamEnd.getElemMeta());
    if (syncFastOnly && !streamEnd.hasPendingEvent() && !streamEnd.isPeerDropped() && !streamEnd.hasPendingBuffer()) {
      return 4294967294;
    }
    return streamEnd.copy({
      isAsync,
      memory,
      ptr,
      count: count2,
      eventCode: ASYNC_EVENT_CODE.STREAM_WRITE,
      componentIdx: componentIdx2,
      stringEncoding,
      realloc: getReallocFn?.(),
      getReallocFn,
      elemMeta,
      deferSyncFinish
    });
  }
  function streamCancelRead(ctx, streamEndWaitableIdx) {
    _debugLog("[streamCancelRead()] args", { ctx, streamEndWaitableIdx });
    const { streamTableIdx, isAsync, componentIdx: componentIdx2 } = ctx;
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate.mayLeave) {
      throw new Error("component instance is not marked as may leave");
    }
    const streamEnd = getStreamEnd({ streamEndWaitableIdx, tableIdx: streamTableIdx });
    if (!streamEnd) {
      throw new WebAssemblyRuntimeError("missing stream end with idx [" + streamEndWaitableIdx + "]");
    }
    if (!(streamEnd instanceof StreamReadableEnd)) {
      throw new Error("invalid stream end, expected value of type [StreamReadableEnd]");
    }
    if (!streamEnd.isCopying()) {
      throw new WebAssemblyRuntimeError("stream end is not copying, cannot cancel");
    }
    streamEnd.setCopyState(StreamReadableEnd.CopyState.CANCELLING_COPY);
    const finishCancel = () => {
      const event = streamEnd.getPendingEvent();
      const { code, payload0: index, payload1: payload } = event;
      if (streamEnd.isCopying()) {
        throw new Error(`stream end (idx [${streamEndWaitableIdx}]) is still in copying state`);
      }
      if (code !== ASYNC_EVENT_CODE.STREAM_READ) {
        throw new Error(`unexpected event code [${code}], expected [ASYNC_EVENT_CODE.STREAM_READ]`);
      }
      if (index !== streamEnd.waitableIdx()) {
        throw new Error("event index does not match stream end");
      }
      _debugLog("[streamCancelRead()] successful cancel", { ctx, streamEndWaitableIdx, streamEnd, event });
      return payload;
    };
    if (!streamEnd.hasPendingEvent()) {
      streamEnd.cancel();
      if (!streamEnd.hasPendingEvent()) {
        if (isAsync) {
          return ASYNC_BLOCKED_CODE;
        }
        const taskMeta = getCurrentTask(componentIdx2);
        if (!taskMeta) {
          throw new Error("missing current task metadata while doing stream transfer");
        }
        const task = taskMeta.task;
        if (!task) {
          throw new Error("missing task while doing stream transfer");
        }
        return task.suspendUntil({
          readyFn: () => streamEnd.hasPendingEvent()
        }).then(finishCancel);
      }
    }
    return finishCancel();
  }
  function streamCancelWrite(ctx, streamEndWaitableIdx) {
    _debugLog("[streamCancelWrite()] args", { ctx, streamEndWaitableIdx });
    const { streamTableIdx, isAsync, componentIdx: componentIdx2 } = ctx;
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate.mayLeave) {
      throw new Error("component instance is not marked as may leave");
    }
    const streamEnd = getStreamEnd({ streamEndWaitableIdx, tableIdx: streamTableIdx });
    if (!streamEnd) {
      throw new WebAssemblyRuntimeError("missing stream end with idx [" + streamEndWaitableIdx + "]");
    }
    if (!(streamEnd instanceof StreamWritableEnd)) {
      throw new Error("invalid stream end, expected value of type [StreamWritableEnd]");
    }
    if (!streamEnd.isCopying()) {
      throw new WebAssemblyRuntimeError("stream end is not copying, cannot cancel");
    }
    streamEnd.setCopyState(StreamWritableEnd.CopyState.CANCELLING_COPY);
    const finishCancel = () => {
      const event = streamEnd.getPendingEvent();
      const { code, payload0: index, payload1: payload } = event;
      if (streamEnd.isCopying()) {
        throw new Error(`stream end (idx [${streamEndWaitableIdx}]) is still in copying state`);
      }
      if (code !== ASYNC_EVENT_CODE.STREAM_WRITE) {
        throw new Error(`unexpected event code [${code}], expected [ASYNC_EVENT_CODE.STREAM_WRITE]`);
      }
      if (index !== streamEnd.waitableIdx()) {
        throw new Error("event index does not match stream end");
      }
      _debugLog("[streamCancelWrite()] successful cancel", { ctx, streamEndWaitableIdx, streamEnd, event });
      return payload;
    };
    if (!streamEnd.hasPendingEvent()) {
      streamEnd.cancel();
      if (!streamEnd.hasPendingEvent()) {
        if (isAsync) {
          return ASYNC_BLOCKED_CODE;
        }
        const taskMeta = getCurrentTask(componentIdx2);
        if (!taskMeta) {
          throw new Error("missing current task metadata while doing stream transfer");
        }
        const task = taskMeta.task;
        if (!task) {
          throw new Error("missing task while doing stream transfer");
        }
        return task.suspendUntil({
          readyFn: () => streamEnd.hasPendingEvent()
        }).then(finishCancel);
      }
    }
    return finishCancel();
  }
  function streamDropReadable(ctx, streamEndWaitableIdx) {
    _debugLog("[streamDropReadable()] args", { ctx, streamEndWaitableIdx });
    const { streamTableIdx, componentIdx: componentIdx2 } = ctx;
    const task = getCurrentTask(componentIdx2);
    if (!task) {
      throw new Error("invalid/missing async task");
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate) {
      throw new Error(`missing component state for component idx [${componentIdx2}]`);
    }
    const streamEnd = getStreamEnd({ tableIdx: streamTableIdx, streamEndWaitableIdx });
    if (!streamEnd) {
      throw new Error(`missing stream (waitable [${streamEndWaitableIdx}], table [${streamTableIdx}], component [${componentIdx2}])`);
    }
    if (!(streamEnd instanceof StreamReadableEnd)) {
      throw new WebAssemblyRuntimeError("invalid stream end class, expected [StreamReadableEnd]");
    }
    if (streamEnd.isCopying()) {
      throw new WebAssemblyRuntimeError("cannot remove busy stream");
    }
    const removedStreamEnd = deleteStreamEnd({ tableIdx: streamTableIdx, streamEndWaitableIdx });
    if (removedStreamEnd !== streamEnd) {
      throw new Error("removed stream end does not match validated stream end");
    }
    streamEnd.drop();
  }
  function streamDropWritable(ctx, streamEndWaitableIdx) {
    _debugLog("[streamDropWritable()] args", { ctx, streamEndWaitableIdx });
    const { streamTableIdx, componentIdx: componentIdx2 } = ctx;
    const task = getCurrentTask(componentIdx2);
    if (!task) {
      throw new Error("invalid/missing async task");
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate) {
      throw new Error(`missing component state for component idx [${componentIdx2}]`);
    }
    const streamEnd = getStreamEnd({ tableIdx: streamTableIdx, streamEndWaitableIdx });
    if (!streamEnd) {
      throw new Error(`missing stream (waitable [${streamEndWaitableIdx}], table [${streamTableIdx}], component [${componentIdx2}])`);
    }
    if (!(streamEnd instanceof StreamWritableEnd)) {
      throw new WebAssemblyRuntimeError("invalid stream end class, expected [StreamWritableEnd]");
    }
    if (streamEnd.isCopying()) {
      throw new WebAssemblyRuntimeError("cannot drop busy stream");
    }
    const removedStreamEnd = deleteStreamEnd({ tableIdx: streamTableIdx, streamEndWaitableIdx });
    if (removedStreamEnd !== streamEnd) {
      throw new Error("removed stream end does not match validated stream end");
    }
    streamEnd.drop();
  }
  function getFutureEnd(args) {
    _debugLog("[getFutureEnd()] args", args);
    const { tableIdx: tableIdx2, futureEndHandle, futureEndWaitableIdx } = args;
    if (tableIdx2 === void 0) {
      throw new Error("missing table idx while getting future end");
    }
    const { table, componentIdx: componentIdx2 } = FUTURE_TABLES[tableIdx2];
    const cstate = getOrCreateAsyncState(componentIdx2);
    let futureEnd;
    if (futureEndWaitableIdx !== void 0) {
      futureEnd = cstate.handles.get(futureEndWaitableIdx);
    } else if (futureEndHandle !== void 0) {
      if (!table) {
        throw new Error(`missing/invalid table [${tableIdx2}] while getting future end`);
      }
      futureEnd = table.get(futureEndHandle);
    } else {
      throw new TypeError("must specify either waitable idx or handle to retrieve future");
    }
    if (!(futureEnd instanceof FutureEnd)) {
      throw new WebAssemblyRuntimeError(`missing future end (tableIdx [${tableIdx2}], handle [${futureEndHandle}], waitableIdx [${futureEndWaitableIdx}])`);
    }
    if (futureEnd.futureTableIdx() !== tableIdx2) {
      throw new WebAssemblyRuntimeError(`future end table idx [${futureEnd.futureTableIdx()}] does not match [${tableIdx2}]`);
    }
    return futureEnd;
  }
  function removeFutureEndFromTable(args) {
    _debugLog("[removeFutureEndFromTable()] args", args);
    const { tableIdx: tableIdx2, futureWaitableIdx } = args;
    if (tableIdx2 === void 0) {
      throw new Error("missing table idx while removing future end");
    }
    if (futureWaitableIdx === void 0) {
      throw new Error("missing future end waitable idx while removing future end");
    }
    const { table, componentIdx: componentIdx2 } = FUTURE_TABLES[tableIdx2];
    if (!table) {
      throw new Error(`missing/invalid table [${tableIdx2}] while removing future end`);
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    const futureEnd = cstate.handles.get(futureWaitableIdx);
    if (!(futureEnd instanceof FutureEnd) || futureEnd.futureTableIdx() !== tableIdx2) {
      throw new WebAssemblyRuntimeError("invalid future end for table [" + tableIdx2 + "]");
    }
    const handle = futureEnd.handle();
    let removed = cstate.handles.remove(futureWaitableIdx);
    if (!removed) {
      throw new Error(`failed to remove futureEnd from handles (waitable idx [${futureWaitableIdx}]), component [${componentIdx2}])`);
    }
    removed = table.remove(handle);
    if (!removed) {
      throw new Error(`failed to remove futureEnd from table (handle [${handle}]), table [${tableIdx2}], component [${componentIdx2}])`);
    }
    return futureEnd;
  }
  function futureRead(ctx, futureEndWaitableIdx, ptr) {
    _debugLog("[futureRead()] args", {
      ctx,
      futureEndWaitableIdx,
      ptr
    });
    const {
      componentIdx: componentIdx2,
      futureTableIdx,
      elemMeta,
      memoryIdx,
      getMemoryFn,
      reallocIdx,
      getReallocFn,
      stringEncoding,
      isAsync
    } = ctx;
    ptr >>>= 0;
    const taskMeta = getCurrentTask(componentIdx2);
    if (!taskMeta) {
      throw new Error("missing task metadata during future operation");
    }
    const task = taskMeta.task;
    if (!task) {
      throw new Error("missing task in metadata during future operation");
    }
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate.mayLeave) {
      throw new Error("component instance is not marked as may leave");
    }
    if (!task.mayBlock() && !isAsync) {
      throw new Error("only tasks that may block may call future.futureRead");
    }
    const futureEnd = getFutureEnd({ tableIdx: futureTableIdx, futureEndWaitableIdx });
    if (!futureEnd) {
      throw new Error(`missing future with waitable idx [${futureEndWaitableIdx}] (component [${componentIdx2}])`);
    }
    if (!(futureEnd instanceof FutureReadableEnd)) {
      throw new WebAssemblyRuntimeError("invalid future end, expected [FutureReadableEnd]");
    }
    if (futureEnd.isDoneState()) {
      const message = futureEnd.isWritable() ? "cannot write to future after previous write succeeded or readable end dropped" : "cannot read from future after previous read succeeded";
      throw new WebAssemblyRuntimeError(message);
    }
    if (!futureEnd.isIdleState()) {
      throw new WebAssemblyRuntimeError("cannot have concurrent operations active on a future/stream");
    }
    if (futureEnd.hasPendingEvent()) {
      const { code: code2, payload0: index2, payload1: payload2 } = futureEnd.getPendingEvent();
      if (code2 !== ASYNC_EVENT_CODE.FUTURE_READ) {
        throw new Error(`mismatched event code [${code2}] (expected ASYNC_EVENT_CODE.FUTURE_READ)`);
      }
      if (index2 !== futureEnd.waitableIdx()) {
        throw new Error("mismatched future end index");
      }
      return payload2;
    }
    futureEnd.guestRead({
      componentIdx: componentIdx2,
      stringEncoding,
      elemMeta,
      memory: getMemoryFn?.(),
      realloc: getReallocFn?.(),
      getReallocFn,
      ptr
    });
    if (!futureEnd.hasPendingEvent()) {
      if (isAsync) {
        futureEnd.setCopyState(FutureEnd.CopyState.ASYNC_COPYING);
        return ASYNC_BLOCKED_CODE;
      } else {
        futureEnd.setCopyState(FutureEnd.CopyState.SYNC_COPYING);
        return task.suspendUntil({
          readyFn: () => futureEnd.hasPendingEvent()
        }).then((completed) => {
          if (!completed || !futureEnd.hasPendingEvent()) {
            throw task.isErrored() ?? new WebAssemblyRuntimeError("synchronous future operation interrupted before completion");
          }
          const { code: code2, payload0: index2, payload1: payload2 } = futureEnd.getPendingEvent();
          if (code2 !== ASYNC_EVENT_CODE.FUTURE_READ) {
            throw new Error(`mismatched event code [${code2}] (expected ASYNC_EVENT_CODE.FUTURE_READ)`);
          }
          if (index2 !== futureEnd.waitableIdx()) {
            throw new Error("mismatched future end index");
          }
          return payload2;
        });
      }
    }
    const { code, payload0: index, payload1: payload } = futureEnd.getPendingEvent();
    if (code !== ASYNC_EVENT_CODE.FUTURE_READ) {
      throw new Error(`mismatched event code [${code}] (expected ASYNC_EVENT_CODE.FUTURE_READ)`);
    }
    if (index !== futureEnd.waitableIdx()) {
      throw new Error("mismatched future end index");
    }
    return payload;
  }
  function futureDropReadable(ctx, futureEndWaitableIdx) {
    _debugLog("[futureDropReadable()] args", { ctx });
    const { componentIdx: componentIdx2, futureTableIdx } = ctx;
    const cstate = getOrCreateAsyncState(componentIdx2);
    if (!cstate.mayLeave) {
      throw new Error("component instance is not marked as may leave");
    }
    const futureEnd = removeFutureEndFromTable({
      tableIdx: futureTableIdx,
      futureWaitableIdx: futureEndWaitableIdx
    });
    if (!(futureEnd instanceof FutureReadableEnd)) {
      throw new WebAssemblyRuntimeError("invalid future end, expected [FutureReadableEnd]");
    }
    futureEnd.drop();
  }
  function _guardMayLeave(componentIdx2, fn) {
    return function(...args) {
      _checkMayLeave(componentIdx2);
      return fn.apply(this, args);
    };
  }
  function _guardTrap(componentIdx2, fn, convertsRangeErrors = false) {
    return function(...args) {
      try {
        return fn.apply(this, args);
      } catch (err) {
        throw _recordTrap(componentIdx2, err, convertsRangeErrors);
      }
    };
  }
  function clampGuest(i, min, max) {
    if (i < min || i > max) {
      throw new TypeError(`must be between ${min} and ${max}`);
    }
    return i;
  }
  const fetchCompile = (url) => fetch(url).then(WebAssembly2.compileStreaming);
  const symbolCabiDispose = /* @__PURE__ */ Symbol.for("cabiDispose");
  const symbolRscHandle = /* @__PURE__ */ Symbol("handle");
  function throwInvalidBool() {
    throw new TypeError("invalid variant discriminant for bool");
  }
  function registerGlobalMemoryForComponent(args) {
    const { componentIdx: componentIdx2, memory, memoryIdx } = args ?? {};
    if (componentIdx2 === void 0) {
      throw new TypeError("missing component idx");
    }
    if (memory === void 0 && memoryIdx === void 0) {
      throw new TypeError("missing both memory & memory idx");
    }
    let inner = GLOBAL_COMPONENT_MEMORY_MAP.get(componentIdx2);
    if (!inner) {
      inner = {};
      GLOBAL_COMPONENT_MEMORY_MAP.set(componentIdx2, inner);
    }
    inner[memoryIdx] = { memory, memoryIdx, componentIdx: componentIdx2 };
  }
  function _suspendingImport(componentIdx2, fn, syncOnly = false, switchesTask = false, convertsRangeErrors = true, callsHost = false) {
    return function(...args) {
      _checkMayLeave(componentIdx2);
      const saved = CURRENT_TASK_META[componentIdx2] ?? null;
      const savedThread = saved ? getCurrentThread(saved.componentIdx, saved.threadID, saved.taskID) : null;
      const mayBlock = savedThread ? savedThread?.task.mayBlock() ?? CURRENT_TASK_MAY_BLOCK.value !== 0 : false;
      if (!saved && !mayBlock && !callsHost) {
        throw new WebAssemblyRuntimeError("cannot block a synchronous task before returning");
      }
      if (syncOnly || !mayBlock) {
        let result;
        try {
          result = fn.apply(null, args);
        } catch (err) {
          CURRENT_TASK_META[componentIdx2] = saved;
          if (!switchesTask) {
            CURRENT_TASK_META.current = saved;
          }
          throw _recordTrap(componentIdx2, err, convertsRangeErrors);
        }
        CURRENT_TASK_META[componentIdx2] = saved;
        if (!switchesTask) {
          CURRENT_TASK_META.current = saved;
        }
        if (result !== null && (typeof result === "object" || typeof result === "function") && typeof result.then === "function") {
          Promise.resolve(result).catch(() => {
          });
          throw new WebAssemblyRuntimeError("cannot block a synchronous task before returning");
        }
        return result;
      }
      return (async () => {
        try {
          const result = await fn.apply(null, args);
          getOrCreateAsyncState(componentIdx2).throwIfInterrupted();
          return result;
        } catch (err) {
          throw _recordTrap(componentIdx2, err, convertsRangeErrors);
        } finally {
          CURRENT_TASK_META[componentIdx2] = saved;
          if (!switchesTask) {
            CURRENT_TASK_META.current = saved;
          }
        }
      })();
    };
  }
  const CONDITIONAL_SUSPENDING_WASM = {};
  function _conditionalSuspending1I32ToI32(fast, slow) {
    return new WebAssembly2.Instance(
      CONDITIONAL_SUSPENDING_WASM._conditionalSuspending1I32ToI32,
      { "": { fast, slow: new WebAssembly2.Suspending(slow) } }
    ).exports.run;
  }
  function _conditionalSuspending2I32ToI32(fast, slow) {
    return new WebAssembly2.Instance(
      CONDITIONAL_SUSPENDING_WASM._conditionalSuspending2I32ToI32,
      { "": { fast, slow: new WebAssembly2.Suspending(slow) } }
    ).exports.run;
  }
  if (!getCoreModule) getCoreModule = (name) => fetchCompile(new URL(`./${name}`, import.meta.url));
  const module0 = getCoreModule("jrender_runtime_wasip3.core.wasm");
  Promise.resolve(module0).catch(() => {
  });
  const module1 = getCoreModule("jrender_runtime_wasip3.core2.wasm");
  Promise.resolve(module1).catch(() => {
  });
  const module2 = getCoreModule("jrender_runtime_wasip3.core3.wasm");
  Promise.resolve(module2).catch(() => {
  });
  const { getEnvironment: getEnvironment2 } = imports["wasi:cli/environment"];
  if (getEnvironment2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'getEnvironment', was 'getEnvironment' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { exit: exit3, exitWithCode: exitWithCode2 } = imports["wasi:cli/exit"];
  if (exit3 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'exit', was 'exit' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  if (exitWithCode2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'exitWithCode', was 'exitWithCode' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { writeViaStream: writeViaStream$1 } = imports["wasi:cli/stderr"];
  if (writeViaStream$1 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'writeViaStream$1', was 'writeViaStream' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { readViaStream: readViaStream2 } = imports["wasi:cli/stdin"];
  if (readViaStream2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'readViaStream', was 'readViaStream' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { writeViaStream: writeViaStream3 } = imports["wasi:cli/stdout"];
  if (writeViaStream3 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'writeViaStream', was 'writeViaStream' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { TerminalInput: TerminalInput2 } = imports["wasi:cli/terminal-input"];
  if (TerminalInput2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'TerminalInput', was 'TerminalInput' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { TerminalOutput: TerminalOutput2 } = imports["wasi:cli/terminal-output"];
  if (TerminalOutput2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'TerminalOutput', was 'TerminalOutput' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { getTerminalStderr: getTerminalStderr2 } = imports["wasi:cli/terminal-stderr"];
  if (getTerminalStderr2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'getTerminalStderr', was 'getTerminalStderr' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { getTerminalStdin: getTerminalStdin2 } = imports["wasi:cli/terminal-stdin"];
  if (getTerminalStdin2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'getTerminalStdin', was 'getTerminalStdin' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { getTerminalStdout: getTerminalStdout2 } = imports["wasi:cli/terminal-stdout"];
  if (getTerminalStdout2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'getTerminalStdout', was 'getTerminalStdout' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { now: now3, waitFor: waitFor2 } = imports["wasi:clocks/monotonic-clock"];
  if (now3 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'now', was 'now' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  if (waitFor2 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'waitFor', was 'waitFor' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  const { now: now$1 } = imports["wasi:clocks/system-clock"];
  if (now$1 === void 0) {
    const err = new Error("unexpectedly undefined instance import 'now$1', was 'now' available at instantiation?");
    console.error("ERROR:", err.toString());
    throw err;
  }
  let gen = (function* _initGenerator() {
    CONDITIONAL_SUSPENDING_WASM._conditionalSuspending1I32ToI32 = (yield getCoreModule("jrender_runtime_wasip3.conditional-suspending-1-i32-to-i32.wasm")) ?? new WebAssembly2.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 6, 1, 96, 1, 127, 1, 127, 2, 17, 2, 0, 4, 102, 97, 115, 116, 0, 0, 0, 4, 115, 108, 111, 119, 0, 0, 3, 2, 1, 0, 7, 7, 1, 3, 114, 117, 110, 0, 2, 10, 25, 1, 23, 1, 1, 127, 32, 0, 16, 0, 34, 1, 65, 126, 71, 4, 127, 32, 1, 5, 32, 0, 16, 1, 11, 11]));
    CONDITIONAL_SUSPENDING_WASM._conditionalSuspending2I32ToI32 = (yield getCoreModule("jrender_runtime_wasip3.conditional-suspending-2-i32-to-i32.wasm")) ?? new WebAssembly2.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 2, 17, 2, 0, 4, 102, 97, 115, 116, 0, 0, 0, 4, 115, 108, 111, 119, 0, 0, 3, 2, 1, 0, 7, 7, 1, 3, 114, 117, 110, 0, 2, 10, 29, 1, 27, 1, 1, 127, 32, 0, 32, 1, 16, 0, 34, 2, 65, 127, 71, 4, 127, 32, 2, 5, 32, 0, 32, 1, 16, 1, 11, 11]));
    const instanceFlags0 = new WebAssembly2.Global({ value: "i32", mutable: true }, 1);
    INSTANCE_FLAGS.set(0, instanceFlags0);
    STREAM_TABLES[0] = { componentIdx: 0, table: new RepTable() };
    FUTURE_TABLES[0] = { componentIdx: 0, table: new RepTable() };
    let exports0;
    const _trampoline13 = function(arg0) {
      let variant0;
      switch (arg0) {
        case 0: {
          variant0 = {
            tag: "ok",
            val: void 0
          };
          break;
        }
        case 1: {
          variant0 = {
            tag: "err",
            val: void 0
          };
          break;
        }
        default: {
          throw new TypeError("invalid variant discriminant for expected");
        }
      }
      _debugLog('[iface="wasi:cli/exit@0.3.0", function="exit"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "exit",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => exit3(variant0))
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      _debugLog('[iface="wasi:cli/exit@0.3.0", function="exit"][Instruction::Return]', {
        funcName: "exit",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline13.fnName = "wasi:cli/exit@0.3.0#exit";
    const _trampoline14 = function(arg0) {
      _debugLog('[iface="wasi:cli/exit@0.3.0", function="exit-with-code"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "exitWithCode",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => exitWithCode2(clampGuest(arg0, 0, 255)))
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      _debugLog('[iface="wasi:cli/exit@0.3.0", function="exit-with-code"][Instruction::Return]', {
        funcName: "exit-with-code",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline14.fnName = "wasi:cli/exit@0.3.0#exitWithCode";
    const _trampoline15 = function(arg0) {
      const streamResult0 = streamNewFromLift({
        componentIdx: 0,
        streamTableIdx: 0,
        streamEndWaitableIdx: arg0,
        payloadLiftFn: _liftFlatU8,
        payloadLowerFn: _lowerFlatU8,
        payloadTypeSize32: 1,
        payloadTypeAlign32: 1
      });
      _debugLog('[iface="wasi:cli/stdout@0.3.0", function="write-via-stream"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "writeViaStream",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => writeViaStream3(streamResult0))
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      if (!_isFutureLowerableObject(ret)) {
        _debugLog("[Instruction::FutureLower] object is not a Promise/Thenable", { ret });
        throw new Error("unrecognized future object (not Promise/Thenable)");
      }
      const cstate1 = getOrCreateAsyncState(0);
      if (!cstate1) {
        throw new Error(`missing component state for component [0]`);
      }
      const stringEncoding1 = "utf8";
      let outermostReadEnd1;
      let futuresList1 = [];
      let future1 = ret;
      let nextFuture1;
      let openedCount1 = -1;
      let futureNestingLevel1 = 0;
      while (futureNestingLevel1 >= 0) {
        const {
          writeEnd,
          writeEndWaitableIdx,
          readEnd,
          readEndWaitableIdx
        } = createFuture(cstate1, {
          tableIdx: 0,
          elemMeta: {
            liftFn: _liftFlatResult({
              caseMetas: [["ok", null, 0, 0, 0, []], [
                "err",
                _liftFlatEnum({
                  caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                  variantSize32: 1,
                  variantAlign32: 1,
                  variantPayloadOffset32: 1,
                  variantFlatCount: 1
                }),
                1,
                1,
                1,
                ["i32"]
              ]],
              variantSize32: 2,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 2,
              variantPayloadFlatTypes: ["i32"]
            }),
            lowerFn: _lowerFlatResult({
              caseMetas: [
                ["ok", null, 2, 1, 1],
                [
                  "err",
                  _lowerFlatEnum({
                    caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                    variantSize32: 1,
                    variantAlign32: 1,
                    variantPayloadOffset32: 1,
                    variantFlatCount: 1
                  }),
                  2,
                  1,
                  1
                ]
              ],
              variantSize32: 2,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 2
            }),
            payloadTypeName: "Result(TypeResultIndex(1))",
            isNone: false,
            isNumeric: false,
            isBorrowed: false,
            isAsyncValue: false,
            flatCount: 2,
            align32: 1,
            size32: 2,
            stringEncoding: stringEncoding1,
            getReallocFn: void 0
          }
        });
        const hostInjectFn1 = _genFutureHostInjectFn({
          promise: future1,
          stringEncoding: stringEncoding1,
          hostWriteEnd: writeEnd
        });
        readEnd.setHostInjectFn(hostInjectFn1);
        const meta1 = {
          isInnermost: futureNestingLevel1 === 0,
          level: futureNestingLevel1
        };
        const innerFuture = future1;
        future1 = {};
        future1[NESTED_FUTURE_SYMBOL] = meta1;
        future1.readEndWaitableIdx = readEndWaitableIdx;
        future1.writeEndWaitableIdx = writeEndWaitableIdx;
        future1.futureTableIdx = 0;
        future1.componentIdx = 0;
        future1.then = async (resolve2, reject2) => {
          let p;
          if (openedCount1 === 0) {
            p = innerFuture;
          } else {
            openedCount1++;
            p = futuresList1[futuresList1.length - (openedCount1 + 1)];
          }
          try {
            resolve2(await p);
          } catch (err) {
            reject2(err);
          }
        };
        outermostReadEnd1 = readEnd;
        futuresList1.push(future1);
        futureNestingLevel1--;
      }
      const readEnd1 = outermostReadEnd1;
      const futureWaitableIdx1 = readEnd1.waitableIdx();
      _debugLog('[iface="wasi:cli/stdout@0.3.0", function="write-via-stream"][Instruction::Return]', {
        funcName: "write-via-stream",
        paramCount: 1,
        async: false,
        postReturn: false
      });
      task.resolve([futureWaitableIdx1]);
      task.exit();
      return futureWaitableIdx1;
    };
    _trampoline15.fnName = "wasi:cli/stdout@0.3.0#writeViaStream";
    const _trampoline16 = function(arg0) {
      const streamResult0 = streamNewFromLift({
        componentIdx: 0,
        streamTableIdx: 0,
        streamEndWaitableIdx: arg0,
        payloadLiftFn: _liftFlatU8,
        payloadLowerFn: _lowerFlatU8,
        payloadTypeSize32: 1,
        payloadTypeAlign32: 1
      });
      _debugLog('[iface="wasi:cli/stderr@0.3.0", function="write-via-stream"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "writeViaStream$1",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => writeViaStream$1(streamResult0))
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      if (!_isFutureLowerableObject(ret)) {
        _debugLog("[Instruction::FutureLower] object is not a Promise/Thenable", { ret });
        throw new Error("unrecognized future object (not Promise/Thenable)");
      }
      const cstate1 = getOrCreateAsyncState(0);
      if (!cstate1) {
        throw new Error(`missing component state for component [0]`);
      }
      const stringEncoding1 = "utf8";
      let outermostReadEnd1;
      let futuresList1 = [];
      let future1 = ret;
      let nextFuture1;
      let openedCount1 = -1;
      let futureNestingLevel1 = 0;
      while (futureNestingLevel1 >= 0) {
        const {
          writeEnd,
          writeEndWaitableIdx,
          readEnd,
          readEndWaitableIdx
        } = createFuture(cstate1, {
          tableIdx: 0,
          elemMeta: {
            liftFn: _liftFlatResult({
              caseMetas: [["ok", null, 0, 0, 0, []], [
                "err",
                _liftFlatEnum({
                  caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                  variantSize32: 1,
                  variantAlign32: 1,
                  variantPayloadOffset32: 1,
                  variantFlatCount: 1
                }),
                1,
                1,
                1,
                ["i32"]
              ]],
              variantSize32: 2,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 2,
              variantPayloadFlatTypes: ["i32"]
            }),
            lowerFn: _lowerFlatResult({
              caseMetas: [
                ["ok", null, 2, 1, 1],
                [
                  "err",
                  _lowerFlatEnum({
                    caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                    variantSize32: 1,
                    variantAlign32: 1,
                    variantPayloadOffset32: 1,
                    variantFlatCount: 1
                  }),
                  2,
                  1,
                  1
                ]
              ],
              variantSize32: 2,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 2
            }),
            payloadTypeName: "Result(TypeResultIndex(1))",
            isNone: false,
            isNumeric: false,
            isBorrowed: false,
            isAsyncValue: false,
            flatCount: 2,
            align32: 1,
            size32: 2,
            stringEncoding: stringEncoding1,
            getReallocFn: void 0
          }
        });
        const hostInjectFn1 = _genFutureHostInjectFn({
          promise: future1,
          stringEncoding: stringEncoding1,
          hostWriteEnd: writeEnd
        });
        readEnd.setHostInjectFn(hostInjectFn1);
        const meta1 = {
          isInnermost: futureNestingLevel1 === 0,
          level: futureNestingLevel1
        };
        const innerFuture = future1;
        future1 = {};
        future1[NESTED_FUTURE_SYMBOL] = meta1;
        future1.readEndWaitableIdx = readEndWaitableIdx;
        future1.writeEndWaitableIdx = writeEndWaitableIdx;
        future1.futureTableIdx = 0;
        future1.componentIdx = 0;
        future1.then = async (resolve2, reject2) => {
          let p;
          if (openedCount1 === 0) {
            p = innerFuture;
          } else {
            openedCount1++;
            p = futuresList1[futuresList1.length - (openedCount1 + 1)];
          }
          try {
            resolve2(await p);
          } catch (err) {
            reject2(err);
          }
        };
        outermostReadEnd1 = readEnd;
        futuresList1.push(future1);
        futureNestingLevel1--;
      }
      const readEnd1 = outermostReadEnd1;
      const futureWaitableIdx1 = readEnd1.waitableIdx();
      _debugLog('[iface="wasi:cli/stderr@0.3.0", function="write-via-stream"][Instruction::Return]', {
        funcName: "write-via-stream",
        paramCount: 1,
        async: false,
        postReturn: false
      });
      task.resolve([futureWaitableIdx1]);
      task.exit();
      return futureWaitableIdx1;
    };
    _trampoline16.fnName = "wasi:cli/stderr@0.3.0#writeViaStream$1";
    const _trampoline17 = function() {
      _debugLog('[iface="wasi:clocks/monotonic-clock@0.3.0", function="now"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "now",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => now3())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      _debugLog('[iface="wasi:clocks/monotonic-clock@0.3.0", function="now"][Instruction::Return]', {
        funcName: "now",
        paramCount: 1,
        async: false,
        postReturn: false
      });
      task.resolve([toUint64(ret)]);
      task.exit();
      return toUint64(ret);
    };
    _trampoline17.fnName = "wasi:clocks/monotonic-clock@0.3.0#now";
    const _trampoline18 = _maybeSyncGenerator(function* (arg0) {
      _debugLog('[iface="wasi:clocks/monotonic-clock@0.3.0", function="wait-for"] [Instruction::CallInterface] (async, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: true,
          entryFnName: "waitFor",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterHost();
      if (!started) {
        _debugLog("[Instruction::CallInterface] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      let ret;
      try {
        ret = yield _withGlobalCurrentThreadMetaAsync({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => {
            const hostRet = waitFor2(BigInt.asUintN(64, BigInt(arg0)));
            subtask?.setHostPendingResult(hostRet);
            return hostRet;
          })
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during async call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      task.resolve([ret]);
      task.exit();
      return ret;
    });
    _trampoline18.fnName = "wasi:clocks/monotonic-clock@0.3.0#waitFor";
    let exports1;
    let memory0;
    let realloc0;
    let realloc0Async;
    const _trampoline20 = function(arg0) {
      _debugLog('[iface="wasi:cli/stdin@0.3.0", function="read-via-stream"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "readViaStream",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => readViaStream2())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      var [tuple0_0, tuple0_1] = ret;
      if (!(symbolAsyncIterator in tuple0_0) && !(symbolIterator in tuple0_0) && !(tuple0_0 instanceof _PlatformReadableStream)) {
        _debugLog("[Instruction::StreamLower] object with no supported stream protocol", { tuple0_0 });
        throw new Error("unrecognized stream object (no supported stream protocol)");
      }
      const cstate1 = getOrCreateAsyncState(0);
      if (!cstate1) {
        throw new Error(`missing component state for component [0]`);
      }
      const { writeEnd: hostWriteEnd1, readEnd: readEnd1 } = createStream(cstate1, {
        tableIdx: 0,
        elemMeta: {
          liftFn: _liftFlatU8,
          lowerFn: _lowerFlatU8,
          payloadTypeName: "U8",
          isNone: false,
          isNumeric: true,
          isBorrowed: false,
          isAsyncValue: false,
          flatCount: 1,
          align32: 1,
          size32: 1,
          // TODO(feat): facilitate non utf8 string encoding for lowered streams
          stringEncoding: "utf8",
          getReallocFn: void 0
        }
      });
      const readFn1 = _genReadFnFromLowerableStream(tuple0_0);
      const hostInjectFn1 = _genStreamHostInjectFn({
        readFn: readFn1,
        hostWriteEnd: hostWriteEnd1,
        readEnd: readEnd1
      });
      readEnd1.setHostInjectFn(hostInjectFn1);
      readEnd1.setHostDropFn(readFn1.drop);
      const streamWaitableIdx1 = readEnd1.waitableIdx();
      dataView(memory0).setInt32((arg0 >>> 0) + 0, streamWaitableIdx1, true);
      if (!_isFutureLowerableObject(tuple0_1)) {
        _debugLog("[Instruction::FutureLower] object is not a Promise/Thenable", { tuple0_1 });
        throw new Error("unrecognized future object (not Promise/Thenable)");
      }
      const cstate2 = getOrCreateAsyncState(0);
      if (!cstate2) {
        throw new Error(`missing component state for component [0]`);
      }
      const stringEncoding2 = "utf8";
      let outermostReadEnd2;
      let futuresList2 = [];
      let future2 = tuple0_1;
      let nextFuture2;
      let openedCount2 = -1;
      let futureNestingLevel2 = 0;
      while (futureNestingLevel2 >= 0) {
        const {
          writeEnd,
          writeEndWaitableIdx,
          readEnd,
          readEndWaitableIdx
        } = createFuture(cstate2, {
          tableIdx: 0,
          elemMeta: {
            liftFn: _liftFlatResult({
              caseMetas: [["ok", null, 0, 0, 0, []], [
                "err",
                _liftFlatEnum({
                  caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                  variantSize32: 1,
                  variantAlign32: 1,
                  variantPayloadOffset32: 1,
                  variantFlatCount: 1
                }),
                1,
                1,
                1,
                ["i32"]
              ]],
              variantSize32: 2,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 2,
              variantPayloadFlatTypes: ["i32"]
            }),
            lowerFn: _lowerFlatResult({
              caseMetas: [
                ["ok", null, 2, 1, 1],
                [
                  "err",
                  _lowerFlatEnum({
                    caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                    variantSize32: 1,
                    variantAlign32: 1,
                    variantPayloadOffset32: 1,
                    variantFlatCount: 1
                  }),
                  2,
                  1,
                  1
                ]
              ],
              variantSize32: 2,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 2
            }),
            payloadTypeName: "Result(TypeResultIndex(1))",
            isNone: false,
            isNumeric: false,
            isBorrowed: false,
            isAsyncValue: false,
            flatCount: 2,
            align32: 1,
            size32: 2,
            stringEncoding: stringEncoding2,
            getReallocFn: void 0
          }
        });
        const hostInjectFn2 = _genFutureHostInjectFn({
          promise: future2,
          stringEncoding: stringEncoding2,
          hostWriteEnd: writeEnd
        });
        readEnd.setHostInjectFn(hostInjectFn2);
        const meta2 = {
          isInnermost: futureNestingLevel2 === 0,
          level: futureNestingLevel2
        };
        const innerFuture = future2;
        future2 = {};
        future2[NESTED_FUTURE_SYMBOL] = meta2;
        future2.readEndWaitableIdx = readEndWaitableIdx;
        future2.writeEndWaitableIdx = writeEndWaitableIdx;
        future2.futureTableIdx = 0;
        future2.componentIdx = 0;
        future2.then = async (resolve2, reject2) => {
          let p;
          if (openedCount2 === 0) {
            p = innerFuture;
          } else {
            openedCount2++;
            p = futuresList2[futuresList2.length - (openedCount2 + 1)];
          }
          try {
            resolve2(await p);
          } catch (err) {
            reject2(err);
          }
        };
        outermostReadEnd2 = readEnd;
        futuresList2.push(future2);
        futureNestingLevel2--;
      }
      const readEnd2 = outermostReadEnd2;
      const futureWaitableIdx2 = readEnd2.waitableIdx();
      dataView(memory0).setInt32((arg0 >>> 0) + 4, futureWaitableIdx2, true);
      _debugLog('[iface="wasi:cli/stdin@0.3.0", function="read-via-stream"][Instruction::Return]', {
        funcName: "read-via-stream",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline20.fnName = "wasi:cli/stdin@0.3.0#readViaStream";
    const _trampoline24 = function(arg0) {
      _debugLog('[iface="wasi:cli/environment@0.3.0", function="get-environment"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "getEnvironment",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => getEnvironment2())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      var vec3 = ret;
      var len3 = vec3.length;
      var result3 = ((...args) => {
        const state = getOrCreateAsyncState(0);
        const previousMayLeave = state.mayLeave;
        const meta = _getGlobalCurrentThreadMeta(0);
        const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
        const previousStorage = thread?.storage;
        if (thread) {
          thread.storage = [0, 0];
        }
        state.mayLeave = false;
        const restore = () => {
          state.mayLeave = previousMayLeave;
          if (thread) {
            thread.storage = previousStorage;
          }
        };
        let result;
        try {
          result = realloc0(...args);
        } catch (err) {
          restore();
          throw err;
        }
        if (result && typeof result.then === "function") {
          return Promise.resolve(result).finally(restore);
        }
        restore();
        return result;
      })(0, 0, 4, len3 * 16);
      if (result3 < 0 || len3 < 0 || len3 > 16777215 || result3 > memory0.buffer.byteLength || len3 > Math.floor((memory0.buffer.byteLength - result3) / 16)) throw new WebAssemblyRuntimeError("wasm trap: out of bounds memory access");
      for (let i = 0; i < vec3.length; i++) {
        const e = vec3[i];
        const base = result3 + i * 16;
        var [tuple0_0, tuple0_1] = e;
        var encodeRes = _utf8AllocateAndEncode(tuple0_0, ((...args) => {
          const state = getOrCreateAsyncState(0);
          const previousMayLeave = state.mayLeave;
          const meta = _getGlobalCurrentThreadMeta(0);
          const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
          const previousStorage = thread?.storage;
          if (thread) {
            thread.storage = [0, 0];
          }
          state.mayLeave = false;
          const restore = () => {
            state.mayLeave = previousMayLeave;
            if (thread) {
              thread.storage = previousStorage;
            }
          };
          let result;
          try {
            result = realloc0(...args);
          } catch (err) {
            restore();
            throw err;
          }
          if (result && typeof result.then === "function") {
            return Promise.resolve(result).finally(restore);
          }
          restore();
          return result;
        }), memory0);
        var ptr1 = encodeRes.ptr;
        var len1 = encodeRes.len;
        dataView(memory0).setUint32(base + 4, len1, true);
        dataView(memory0).setUint32(base + 0, ptr1, true);
        var encodeRes = _utf8AllocateAndEncode(tuple0_1, ((...args) => {
          const state = getOrCreateAsyncState(0);
          const previousMayLeave = state.mayLeave;
          const meta = _getGlobalCurrentThreadMeta(0);
          const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
          const previousStorage = thread?.storage;
          if (thread) {
            thread.storage = [0, 0];
          }
          state.mayLeave = false;
          const restore = () => {
            state.mayLeave = previousMayLeave;
            if (thread) {
              thread.storage = previousStorage;
            }
          };
          let result;
          try {
            result = realloc0(...args);
          } catch (err) {
            restore();
            throw err;
          }
          if (result && typeof result.then === "function") {
            return Promise.resolve(result).finally(restore);
          }
          restore();
          return result;
        }), memory0);
        var ptr2 = encodeRes.ptr;
        var len2 = encodeRes.len;
        dataView(memory0).setUint32(base + 12, len2, true);
        dataView(memory0).setUint32(base + 8, ptr2, true);
      }
      dataView(memory0).setUint32((arg0 >>> 0) + 4, len3, true);
      dataView(memory0).setUint32((arg0 >>> 0) + 0, result3, true);
      _debugLog('[iface="wasi:cli/environment@0.3.0", function="get-environment"][Instruction::Return]', {
        funcName: "get-environment",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline24.fnName = "wasi:cli/environment@0.3.0#getEnvironment";
    const handleTable0 = [T_FLAG, 0];
    handleTable0._createdReps = /* @__PURE__ */ new Set();
    handleTable0._componentIdx = 0;
    const captureTable0 = /* @__PURE__ */ new Map();
    let captureCnt0 = 0;
    HANDLE_TABLES[0] = handleTable0;
    const _trampoline25 = function(arg0) {
      _debugLog('[iface="wasi:cli/terminal-stdin@0.3.0", function="get-terminal-stdin"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "getTerminalStdin",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => getTerminalStdin2())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      var variant1 = ret;
      if (variant1 === null || variant1 === void 0) {
        dataView(memory0).setInt8((arg0 >>> 0) + 0, 0, true);
      } else {
        const e = variant1;
        dataView(memory0).setInt8((arg0 >>> 0) + 0, 1, true);
        if (!(e instanceof TerminalInput2)) {
          throw new TypeError('Resource error: Not a valid "TerminalInput" resource.');
        }
        var handle0 = e[symbolRscHandle];
        if (!handle0) {
          const rep2 = (e[symbolRscRep] ?? ++captureCnt0) >>> 0;
          captureTable0.set(rep2, e);
          handle0 = rscTableCreateOwn(handleTable0, rep2);
        }
        dataView(memory0).setInt32((arg0 >>> 0) + 4, handle0, true);
      }
      _debugLog('[iface="wasi:cli/terminal-stdin@0.3.0", function="get-terminal-stdin"][Instruction::Return]', {
        funcName: "get-terminal-stdin",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline25.fnName = "wasi:cli/terminal-stdin@0.3.0#getTerminalStdin";
    const handleTable1 = [T_FLAG, 0];
    handleTable1._createdReps = /* @__PURE__ */ new Set();
    handleTable1._componentIdx = 0;
    const captureTable1 = /* @__PURE__ */ new Map();
    let captureCnt1 = 0;
    HANDLE_TABLES[1] = handleTable1;
    const _trampoline26 = function(arg0) {
      _debugLog('[iface="wasi:cli/terminal-stdout@0.3.0", function="get-terminal-stdout"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "getTerminalStdout",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => getTerminalStdout2())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      var variant1 = ret;
      if (variant1 === null || variant1 === void 0) {
        dataView(memory0).setInt8((arg0 >>> 0) + 0, 0, true);
      } else {
        const e = variant1;
        dataView(memory0).setInt8((arg0 >>> 0) + 0, 1, true);
        if (!(e instanceof TerminalOutput2)) {
          throw new TypeError('Resource error: Not a valid "TerminalOutput" resource.');
        }
        var handle0 = e[symbolRscHandle];
        if (!handle0) {
          const rep2 = (e[symbolRscRep] ?? ++captureCnt1) >>> 0;
          captureTable1.set(rep2, e);
          handle0 = rscTableCreateOwn(handleTable1, rep2);
        }
        dataView(memory0).setInt32((arg0 >>> 0) + 4, handle0, true);
      }
      _debugLog('[iface="wasi:cli/terminal-stdout@0.3.0", function="get-terminal-stdout"][Instruction::Return]', {
        funcName: "get-terminal-stdout",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline26.fnName = "wasi:cli/terminal-stdout@0.3.0#getTerminalStdout";
    const _trampoline27 = function(arg0) {
      _debugLog('[iface="wasi:cli/terminal-stderr@0.3.0", function="get-terminal-stderr"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "getTerminalStderr",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => getTerminalStderr2())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      var variant1 = ret;
      if (variant1 === null || variant1 === void 0) {
        dataView(memory0).setInt8((arg0 >>> 0) + 0, 0, true);
      } else {
        const e = variant1;
        dataView(memory0).setInt8((arg0 >>> 0) + 0, 1, true);
        if (!(e instanceof TerminalOutput2)) {
          throw new TypeError('Resource error: Not a valid "TerminalOutput" resource.');
        }
        var handle0 = e[symbolRscHandle];
        if (!handle0) {
          const rep2 = (e[symbolRscRep] ?? ++captureCnt1) >>> 0;
          captureTable1.set(rep2, e);
          handle0 = rscTableCreateOwn(handleTable1, rep2);
        }
        dataView(memory0).setInt32((arg0 >>> 0) + 4, handle0, true);
      }
      _debugLog('[iface="wasi:cli/terminal-stderr@0.3.0", function="get-terminal-stderr"][Instruction::Return]', {
        funcName: "get-terminal-stderr",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline27.fnName = "wasi:cli/terminal-stderr@0.3.0#getTerminalStderr";
    const _trampoline28 = function(arg0) {
      _debugLog('[iface="wasi:clocks/system-clock@0.3.0", function="now"] [Instruction::CallInterface] (sync, @ enter)');
      const hostProvided = true;
      let parentTask;
      let task;
      let threadID;
      let subtask;
      const createTask = () => {
        ({ task, threadID } = createNewCurrentImplicitThread({
          componentIdx: -1,
          isAsync: false,
          entryFnName: "now$1",
          getCallbackFn: () => null,
          callbackFnName: null,
          errHandling: "none",
          callingWasmExport: false
        }));
      };
      taskCreation: {
        parentTask = getCurrentTask(
          0,
          _getGlobalCurrentThreadMeta(0)?.taskID
        )?.task;
        if (!parentTask) {
          createTask();
          break taskCreation;
        }
        createTask();
        if (hostProvided) {
          subtask = parentTask.getLatestSubtask();
          if (!subtask) {
            throw new Error(`Missing subtask (in parent task [${parentTask.id()}]) for host import, has the import been lowered? (ensure asyncImports are set properly)`);
          }
          task.setParentSubtask(subtask);
        }
      }
      const started = task.enterSync();
      let ret;
      try {
        ret = _withGlobalCurrentThreadMeta({
          componentIdx: task.componentIdx(),
          taskID: task.id(),
          threadID,
          fn: () => _trackHostOperation(() => now$1())
        });
      } catch (err) {
        _debugLog("[Instruction::CallInterface] error during sync call", {
          taskID: task.id(),
          subtaskID: task.getParentSubtask()?.id(),
          err
        });
        getOrCreateAsyncState(0).markTrapped(err);
        task.setErrored(err);
        task.reject(err);
        task.exit();
        throw err;
      }
      var { seconds: v0_0, nanoseconds: v0_1 } = ret;
      dataView(memory0).setBigInt64((arg0 >>> 0) + 0, toInt64(v0_0), true);
      dataView(memory0).setInt32((arg0 >>> 0) + 8, toUint32(v0_1), true);
      _debugLog('[iface="wasi:clocks/system-clock@0.3.0", function="now"][Instruction::Return]', {
        funcName: "now",
        paramCount: 0,
        async: false,
        postReturn: false
      });
      task.resolve([ret]);
      task.exit();
    };
    _trampoline28.fnName = "wasi:clocks/system-clock@0.3.0#now$1";
    let exports2;
    let realloc1;
    let realloc1Async;
    let postReturn0;
    let postReturn0Async;
    let postReturn1;
    let postReturn1Async;
    let postReturn2;
    let postReturn2Async;
    let postReturn3;
    let postReturn3Async;
    let postReturn4;
    let postReturn4Async;
    let exports2Hook42;
    async function load(arg0, arg1, arg2, arg3, arg4) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook42",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(14);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg0;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="load"][Instruction::CallWasm] enter', {
              funcName: "load",
              paramCount: 6,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook42(ptr0, len0, +arg1, +arg2, +arg3, arg4 ? 1 : 0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="load"][Instruction::Return]', {
              funcName: "load",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook45;
    async function resize(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook45",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="resize"][Instruction::CallWasm] enter', {
              funcName: "resize",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook45(+arg0, +arg1, +arg2)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="resize"][Instruction::Return]', {
              funcName: "resize",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook41;
    async function frame(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook41",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="frame"][Instruction::CallWasm] enter', {
              funcName: "frame",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook41(+arg0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="frame"][Instruction::Return]', {
              funcName: "frame",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook44;
    async function reduced(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook44",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="reduced"][Instruction::CallWasm] enter', {
              funcName: "reduced",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook44(arg0 ? 1 : 0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="reduced"][Instruction::Return]', {
              funcName: "reduced",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook43;
    async function pointer(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook43",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="pointer"][Instruction::CallWasm] enter', {
              funcName: "pointer",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook43(toUint32(arg0), +arg1, +arg2)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="pointer"][Instruction::Return]', {
              funcName: "pointer",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook47;
    async function visible(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook47",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="visible"][Instruction::CallWasm] enter', {
              funcName: "visible",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook47(arg0 ? 1 : 0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="visible"][Instruction::Return]', {
              funcName: "visible",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook46;
    async function seek(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook46",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="seek"][Instruction::CallWasm] enter', {
              funcName: "seek",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook46(+arg0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="seek"][Instruction::Return]', {
              funcName: "seek",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook36;
    async function aspect() {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook36",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(20);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="aspect"][Instruction::CallWasm] enter', {
              funcName: "aspect",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook36()
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="aspect"][Instruction::Return]', {
              funcName: "aspect",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook40;
    async function clicks() {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook40",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="clicks"][Instruction::CallWasm] enter', {
              funcName: "clicks",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook40()
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="clicks"][Instruction::Return]', {
              funcName: "clicks",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook39;
    async function bufLen(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook39",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="buf-len"][Instruction::CallWasm] enter', {
              funcName: "buf-len",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook39(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="buf-len"][Instruction::Return]', {
              funcName: "buf-len",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook37;
    async function buf2(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook37",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(21);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="buf"][Instruction::CallWasm] enter', {
              funcName: "buf",
              paramCount: 1,
              async: false,
              postReturn: true
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook37(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            var ptr0 = dataView(memory0).getUint32((ret >>> 0) + 0, true) >>> 0;
            var len0 = dataView(memory0).getUint32((ret >>> 0) + 4, true);
            if (ptr0 < 0 || len0 < 0 || len0 > 268435455 || ptr0 > memory0.buffer.byteLength || len0 > Math.floor((memory0.buffer.byteLength - ptr0) / 1)) throw new WebAssemblyRuntimeError("wasm trap: out of bounds memory access");
            if (ptr0 % 1 !== 0) throw new TypeError(`list pointer [${ptr0}] is not aligned to 1`);
            var result0 = new Uint8Array(memory0.buffer.slice(ptr0, ptr0 + len0 * 1));
            _debugLog('[iface="jrender:runtime/runtime@0.1.0", function="buf"][Instruction::Return]', {
              funcName: "buf",
              paramCount: 1,
              async: false,
              postReturn: true
            });
            task.resolve([result0]);
            const retCopy = result0;
            let cstate = getOrCreateAsyncState(0);
            cstate.mayLeave = false;
            try {
              postReturn0(ret);
            } catch (err) {
              err = _postReturnTrap(0, err);
              task.reject(err);
              throw err;
            }
            cstate.mayLeave = true;
            task.exit();
            return retCopy;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook7;
    async function create(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook7",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="create"][Instruction::CallWasm] enter', {
              funcName: "create",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook7(+arg0, +arg1, +arg2)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="create"][Instruction::Return]', {
              funcName: "create",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook13;
    async function free(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook13",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(1);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="free"][Instruction::CallWasm] enter', {
              funcName: "free",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook13(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="free"][Instruction::Return]', {
              funcName: "free",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook18;
    async function load$1(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook18",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(14);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg1;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="load"][Instruction::CallWasm] enter', {
              funcName: "load",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook18(toUint32(arg0), ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="load"][Instruction::Return]', {
              funcName: "load",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook22;
    async function patch(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook22",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(14);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg1;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="patch"][Instruction::CallWasm] enter', {
              funcName: "patch",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook22(toUint32(arg0), ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="patch"][Instruction::Return]', {
              funcName: "patch",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook25;
    async function resize$1(arg0, arg1, arg2, arg3) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook25",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="resize"][Instruction::CallWasm] enter', {
              funcName: "resize",
              paramCount: 4,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook25(toUint32(arg0), +arg1, +arg2, +arg3)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="resize"][Instruction::Return]', {
              funcName: "resize",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook6;
    async function compact(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook6",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="compact"][Instruction::CallWasm] enter', {
              funcName: "compact",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook6(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="compact"][Instruction::Return]', {
              funcName: "compact",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook23;
    async function pointer$1(arg0, arg1, arg2, arg3, arg4) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook23",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="pointer"][Instruction::CallWasm] enter', {
              funcName: "pointer",
              paramCount: 5,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook23(toUint32(arg0), toUint32(arg1), +arg2, +arg3, toUint32(arg4))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="pointer"][Instruction::Return]', {
              funcName: "pointer",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook24;
    async function pointer2(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook24",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="pointer2"][Instruction::CallWasm] enter', {
              funcName: "pointer2",
              paramCount: 7,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook24(toUint32(arg0), toUint32(arg1), +arg2, +arg3, toUint32(arg4), toUint32(arg5), toUint32(arg6))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="pointer2"][Instruction::Return]', {
              funcName: "pointer2",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook8;
    async function dragThreshold(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook8",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(1);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="drag-threshold"][Instruction::CallWasm] enter', {
              funcName: "drag-threshold",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook8(toUint32(arg0), +arg1)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="drag-threshold"][Instruction::Return]', {
              funcName: "drag-threshold",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook33;
    async function wheel(arg0, arg1, arg2, arg3, arg4) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook33",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="wheel"][Instruction::CallWasm] enter', {
              funcName: "wheel",
              paramCount: 5,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook33(toUint32(arg0), +arg1, +arg2, +arg3, +arg4)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="wheel"][Instruction::Return]', {
              funcName: "wheel",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook17;
    async function key(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook17",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="key"][Instruction::CallWasm] enter', {
              funcName: "key",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook17(toUint32(arg0), arg1 ? 1 : 0, toUint32(arg2))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="key"][Instruction::Return]', {
              funcName: "key",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook29;
    async function scroll(arg0, arg1, arg2, arg3) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook29",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll"][Instruction::CallWasm] enter', {
              funcName: "scroll",
              paramCount: 4,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook29(toUint32(arg0), toUint32(arg1), +arg2, +arg3)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll"][Instruction::Return]', {
              funcName: "scroll",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook31;
    async function scrollX(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook31",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(20);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll-x"][Instruction::CallWasm] enter', {
              funcName: "scroll-x",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook31(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll-x"][Instruction::Return]', {
              funcName: "scroll-x",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook32;
    async function scrollY(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook32",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(20);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll-y"][Instruction::CallWasm] enter', {
              funcName: "scroll-y",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook32(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll-y"][Instruction::Return]', {
              funcName: "scroll-y",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook30;
    async function scrollAt(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook30",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll-at"][Instruction::CallWasm] enter', {
              funcName: "scroll-at",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook30(toUint32(arg0), +arg1, +arg2)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scroll-at"][Instruction::Return]', {
              funcName: "scroll-at",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook21;
    async function nodeFlags(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook21",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="node-flags"][Instruction::CallWasm] enter', {
              funcName: "node-flags",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook21(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="node-flags"][Instruction::Return]', {
              funcName: "node-flags",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook16;
    async function hit(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook16",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="hit"][Instruction::CallWasm] enter', {
              funcName: "hit",
              paramCount: 3,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook16(toUint32(arg0), +arg1, +arg2)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="hit"][Instruction::Return]', {
              funcName: "hit",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook28;
    async function sceneFlags(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook28",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scene-flags"][Instruction::CallWasm] enter', {
              funcName: "scene-flags",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook28(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="scene-flags"][Instruction::Return]', {
              funcName: "scene-flags",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook5;
    async function clean(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook5",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(1);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="clean"][Instruction::CallWasm] enter', {
              funcName: "clean",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook5(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="clean"][Instruction::Return]', {
              funcName: "clean",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook9;
    async function eventsClear(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook9",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(1);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="events-clear"][Instruction::CallWasm] enter', {
              funcName: "events-clear",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook9(toUint32(arg0))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="events-clear"][Instruction::Return]', {
              funcName: "events-clear",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook4;
    async function bufLen$1(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook4",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="buf-len"][Instruction::CallWasm] enter', {
              funcName: "buf-len",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook4(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="buf-len"][Instruction::Return]', {
              funcName: "buf-len",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook2;
    async function buf$1(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook2",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(21);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="buf"][Instruction::CallWasm] enter', {
              funcName: "buf",
              paramCount: 2,
              async: false,
              postReturn: true
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook2(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            var ptr0 = dataView(memory0).getUint32((ret >>> 0) + 0, true) >>> 0;
            var len0 = dataView(memory0).getUint32((ret >>> 0) + 4, true);
            if (ptr0 < 0 || len0 < 0 || len0 > 268435455 || ptr0 > memory0.buffer.byteLength || len0 > Math.floor((memory0.buffer.byteLength - ptr0) / 1)) throw new WebAssemblyRuntimeError("wasm trap: out of bounds memory access");
            if (ptr0 % 1 !== 0) throw new TypeError(`list pointer [${ptr0}] is not aligned to 1`);
            var result0 = new Uint8Array(memory0.buffer.slice(ptr0, ptr0 + len0 * 1));
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="buf"][Instruction::Return]', {
              funcName: "buf",
              paramCount: 1,
              async: false,
              postReturn: true
            });
            task.resolve([result0]);
            const retCopy = result0;
            let cstate = getOrCreateAsyncState(0);
            cstate.mayLeave = false;
            try {
              postReturn1(ret);
            } catch (err) {
              err = _postReturnTrap(0, err);
              task.reject(err);
              throw err;
            }
            cstate.mayLeave = true;
            task.exit();
            return retCopy;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook11;
    async function font(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook11",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(14);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg0;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="font"][Instruction::CallWasm] enter', {
              funcName: "font",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook11(ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="font"][Instruction::Return]', {
              funcName: "font",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook19;
    async function measure(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook19",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(20);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg2;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="measure"][Instruction::CallWasm] enter', {
              funcName: "measure",
              paramCount: 4,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook19(toUint32(arg0), +arg1, ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="measure"][Instruction::Return]', {
              funcName: "measure",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook10;
    async function fit(arg0, arg1, arg2, arg3, arg4) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook10",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg4;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="fit"][Instruction::CallWasm] enter', {
              funcName: "fit",
              paramCount: 6,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook10(toUint32(arg0), +arg1, +arg2, arg3 ? 1 : 0, ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="fit"][Instruction::Return]', {
              funcName: "fit",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook12;
    async function fontMetrics(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook12",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(20);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="font-metrics"][Instruction::CallWasm] enter', {
              funcName: "font-metrics",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook12(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="font-metrics"][Instruction::Return]', {
              funcName: "font-metrics",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret]);
            task.exit();
            return ret;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook15;
    async function hasGlyph(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook15",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(18);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="has-glyph"][Instruction::CallWasm] enter', {
              funcName: "has-glyph",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook15(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            var bool0 = ret;
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="has-glyph"][Instruction::Return]', {
              funcName: "has-glyph",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([bool0 == 0 ? false : bool0 == 1 ? true : throwInvalidBool()]);
            task.exit();
            return bool0 == 0 ? false : bool0 == 1 ? true : throwInvalidBool();
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook14;
    async function glyphCp(arg0, arg1) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook14",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="glyph-cp"][Instruction::CallWasm] enter', {
              funcName: "glyph-cp",
              paramCount: 2,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook14(toUint32(arg0), toUint32(arg1))
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="glyph-cp"][Instruction::Return]', {
              funcName: "glyph-cp",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook34;
    async function wrap(arg0, arg1, arg2, arg3, arg4, arg5) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook34",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(21);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg5;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="wrap"][Instruction::CallWasm] enter', {
              funcName: "wrap",
              paramCount: 7,
              async: false,
              postReturn: true
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook34(toUint32(arg0), +arg1, +arg2, toUint32(arg3), arg4 ? 1 : 0, ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            var ptr1 = dataView(memory0).getUint32((ret >>> 0) + 0, true) >>> 0;
            var len1 = dataView(memory0).getUint32((ret >>> 0) + 4, true);
            if (ptr1 < 0 || len1 < 0 || len1 > 268435455 || ptr1 > memory0.buffer.byteLength || len1 > Math.floor((memory0.buffer.byteLength - ptr1) / 1)) throw new WebAssemblyRuntimeError("wasm trap: out of bounds memory access");
            if (ptr1 % 1 !== 0) throw new TypeError(`list pointer [${ptr1}] is not aligned to 1`);
            var result1 = new Uint8Array(memory0.buffer.slice(ptr1, ptr1 + len1 * 1));
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="wrap"][Instruction::Return]', {
              funcName: "wrap",
              paramCount: 1,
              async: false,
              postReturn: true
            });
            task.resolve([result1]);
            const retCopy = result1;
            let cstate = getOrCreateAsyncState(0);
            cstate.mayLeave = false;
            try {
              postReturn2(ret);
            } catch (err) {
              err = _postReturnTrap(0, err);
              task.reject(err);
              throw err;
            }
            cstate.mayLeave = true;
            task.exit();
            return retCopy;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook0;
    async function advances(arg0, arg1, arg2) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook0",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(21);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg2;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="advances"][Instruction::CallWasm] enter', {
              funcName: "advances",
              paramCount: 4,
              async: false,
              postReturn: true
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook0(toUint32(arg0), +arg1, ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            var ptr1 = dataView(memory0).getUint32((ret >>> 0) + 0, true) >>> 0;
            var len1 = dataView(memory0).getUint32((ret >>> 0) + 4, true);
            if (ptr1 < 0 || len1 < 0 || len1 > 268435455 || ptr1 > memory0.buffer.byteLength || len1 > Math.floor((memory0.buffer.byteLength - ptr1) / 1)) throw new WebAssemblyRuntimeError("wasm trap: out of bounds memory access");
            if (ptr1 % 1 !== 0) throw new TypeError(`list pointer [${ptr1}] is not aligned to 1`);
            var result1 = new Uint8Array(memory0.buffer.slice(ptr1, ptr1 + len1 * 1));
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="advances"][Instruction::Return]', {
              funcName: "advances",
              paramCount: 1,
              async: false,
              postReturn: true
            });
            task.resolve([result1]);
            const retCopy = result1;
            let cstate = getOrCreateAsyncState(0);
            cstate.mayLeave = false;
            try {
              postReturn3(ret);
            } catch (err) {
              err = _postReturnTrap(0, err);
              task.reject(err);
              throw err;
            }
            cstate.mayLeave = true;
            task.exit();
            return retCopy;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook26;
    async function rich(arg0) {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook26",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(35);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (true) {
        task.setReturnMemoryIdx(0);
        task.setReturnMemory(/* @__PURE__ */ (() => memory0)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            var val0 = arg0;
            var len0 = Array.isArray(val0) ? val0.length : val0.byteLength;
            var ptr0 = ((...args) => {
              const state = getOrCreateAsyncState(0);
              const previousMayLeave = state.mayLeave;
              const meta = _getGlobalCurrentThreadMeta(0);
              const thread = meta && getCurrentThread(meta.componentIdx, meta.threadID, meta.taskID)?.thread;
              const previousStorage = thread?.storage;
              if (thread) {
                thread.storage = [0, 0];
              }
              state.mayLeave = false;
              const restore = () => {
                state.mayLeave = previousMayLeave;
                if (thread) {
                  thread.storage = previousStorage;
                }
              };
              let result;
              try {
                result = realloc1(...args);
              } catch (err) {
                restore();
                throw err;
              }
              if (result && typeof result.then === "function") {
                return Promise.resolve(result).finally(restore);
              }
              restore();
              return result;
            })(0, 0, 1, len0 * 1);
            let valData0;
            const valLenBytes0 = len0 * 1;
            if (Array.isArray(val0)) {
              let offset = 0;
              const dv0 = new DataView(memory0.buffer);
              for (const v of val0) {
                _requireValidNumericPrimitive.bind(null, "u8")(v);
                dv0.setUint8(ptr0 + offset, v, true);
                offset += 1;
              }
            } else {
              valData0 = new Uint8Array(val0.buffer || val0, val0.byteOffset, valLenBytes0);
              const out0 = new Uint8Array(memory0.buffer, ptr0, valLenBytes0);
              out0.set(valData0);
            }
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="rich"][Instruction::CallWasm] enter', {
              funcName: "rich",
              paramCount: 2,
              async: false,
              postReturn: true
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook26(ptr0, len0)
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            var ptr1 = dataView(memory0).getUint32((ret >>> 0) + 8, true) >>> 0;
            var len1 = dataView(memory0).getUint32((ret >>> 0) + 12, true);
            if (ptr1 < 0 || len1 < 0 || len1 > 268435455 || ptr1 > memory0.buffer.byteLength || len1 > Math.floor((memory0.buffer.byteLength - ptr1) / 1)) throw new WebAssemblyRuntimeError("wasm trap: out of bounds memory access");
            if (ptr1 % 1 !== 0) throw new TypeError(`list pointer [${ptr1}] is not aligned to 1`);
            var result1 = new Uint8Array(memory0.buffer.slice(ptr1, ptr1 + len1 * 1));
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="rich"][Instruction::Return]', {
              funcName: "rich",
              paramCount: 1,
              async: false,
              postReturn: true
            });
            task.resolve([[dataView(memory0).getInt32((ret >>> 0) + 0, true) >>> 0, dataView(memory0).getInt32((ret >>> 0) + 4, true) >>> 0, result1]]);
            const retCopy = [dataView(memory0).getInt32((ret >>> 0) + 0, true) >>> 0, dataView(memory0).getInt32((ret >>> 0) + 4, true) >>> 0, result1];
            let cstate = getOrCreateAsyncState(0);
            cstate.mayLeave = false;
            try {
              postReturn4(ret);
            } catch (err) {
              err = _postReturnTrap(0, err);
              task.reject(err);
              throw err;
            }
            cstate.mayLeave = true;
            task.exit();
            return retCopy;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    let exports2Hook20;
    async function memPages() {
      const hostProvided = false;
      getOrCreateAsyncState(0).throwIfTrapped();
      const { task, threadID } = createNewCurrentImplicitThread({
        componentIdx: 0,
        isAsync: false,
        isManualAsync: true,
        preserveFutureResult: false,
        entryFnName: "exports2Hook20",
        getCallbackFn: () => null,
        callbackFnName: null,
        errHandling: "none",
        callingWasmExport: true
      });
      task.setCalleeIsAsync(false);
      task.setFuncTypeIsAsync(false);
      task.setReturnResultTypeIdx(16);
      const started = await task.enter();
      if (!started) {
        _debugLog("[Instruction::AsyncTaskReturn] failed to enter task", {
          taskID: task.id(),
          subtaskID: task.currentSubtask()?.id()
        });
        throw task.isErrored() ?? new Error("failed to enter task");
      }
      try {
        getOrCreateAsyncState(0).throwIfInterrupted();
      } catch (err) {
        task.setErrored(err);
        task.reject(err);
        task.exit({ skipExclusiveLockCheck: true });
        throw err;
      }
      CURRENT_TASK_MAY_BLOCK.value = task.mayBlock() ? 1 : 0;
      if (false) {
        task.setReturnMemoryIdx(null);
        task.setReturnMemory(/* @__PURE__ */ (() => null)());
      }
      return await _withGlobalCurrentThreadMetaAsync({
        taskID: task.id(),
        threadID,
        componentIdx: task.componentIdx(),
        fn: async () => {
          try {
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="mem-pages"][Instruction::CallWasm] enter', {
              funcName: "mem-pages",
              paramCount: 0,
              async: false,
              postReturn: false
            });
            let ret;
            try {
              ret = await _withGlobalCurrentThreadMeta({
                taskID: task.id(),
                threadID,
                componentIdx: task.componentIdx(),
                fn: () => exports2Hook20()
              });
            } catch (err) {
              _debugLog("[Instruction::CallWasm] error during async call", {
                taskID: task.id(),
                err
              });
              getOrCreateAsyncState(0).markTrapped(err);
              task.setErrored(err);
              task.reject(err);
              task.exit();
              return task.completionPromise();
            }
            task.endFirstSlice();
            _debugLog('[iface="jrender:runtime/drawlist@0.1.0", function="mem-pages"][Instruction::Return]', {
              funcName: "mem-pages",
              paramCount: 1,
              async: false,
              postReturn: false
            });
            task.resolve([ret >>> 0]);
            task.exit();
            return ret >>> 0;
          } catch (err) {
            if (!task.isResolvedState()) {
              task.setErrored(err);
              task.reject(err);
            }
            if (!task.isExited()) {
              task.exit({ skipExclusiveLockCheck: true });
            }
            throw err;
          }
        }
      });
    }
    const trampoline0 = streamNew.bind(null, {
      streamTableIdx: 0,
      callerComponentIdx: 0,
      elemMeta: {
        liftFn: _liftFlatU8,
        lowerFn: _lowerFlatU8,
        payloadTypeName: "U8",
        isNone: false,
        isNumeric: true,
        isBorrowed: false,
        isAsyncValue: false,
        typedArray: Uint8Array,
        flatCount: 1,
        align32: 1,
        size32: 1
      }
    });
    const trampoline1 = streamDropReadable.bind(null, {
      streamTableIdx: 0,
      componentIdx: 0
    });
    const trampoline2 = futureDropReadable.bind(
      null,
      {
        futureTableIdx: 0,
        componentIdx: 0
      }
    );
    function trampoline3(handle) {
      const handleEntry = rscTableRemove(handleTable0, handle);
      if (handleEntry.own) {
        const rsc = captureTable0.get(handleEntry.rep);
        if (rsc) {
          if (rsc[symbolDispose3]) rsc[symbolDispose3]();
          captureTable0.delete(handleEntry.rep);
        } else if (TerminalInput2[symbolCabiDispose]) {
          TerminalInput2[symbolCabiDispose](handleEntry.rep);
        }
      }
    }
    function trampoline4(handle) {
      const handleEntry = rscTableRemove(handleTable1, handle);
      if (handleEntry.own) {
        const rsc = captureTable1.get(handleEntry.rep);
        if (rsc) {
          if (rsc[symbolDispose3]) rsc[symbolDispose3]();
          captureTable1.delete(handleEntry.rep);
        } else if (TerminalOutput2[symbolCabiDispose]) {
          TerminalOutput2[symbolCabiDispose](handleEntry.rep);
        }
      }
    }
    const trampoline5 = new WebAssembly2.Suspending(_suspendingImport(0, streamCancelRead.bind(null, {
      streamTableIdx: 0,
      isAsync: false,
      componentIdx: 0
    })));
    const trampoline6 = new WebAssembly2.Suspending(_suspendingImport(0, streamCancelWrite.bind(null, {
      streamTableIdx: 0,
      isAsync: false,
      componentIdx: 0
    })));
    const trampoline7 = streamDropWritable.bind(null, {
      streamTableIdx: 0,
      componentIdx: 0
    });
    const trampoline8Cancel = subtaskCancel.bind(null, 0, false);
    const trampoline8 = _conditionalSuspending1I32ToI32(
      _guardTrap(0, trampoline8Cancel, true),
      _suspendingImport(0, (subtaskRep) => trampoline8Cancel(subtaskRep, true))
    );
    const trampoline9 = subtaskDrop.bind(
      null,
      0
    );
    const trampoline10 = waitableSetNew.bind(null, 0);
    const trampoline11 = waitableJoin.bind(null, 0);
    const trampoline12 = waitableSetDrop.bind(null, 0);
    let trampoline13 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 13,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline13.manuallyAsync,
        paramLiftFns: [
          _liftFlatResult({
            caseMetas: [["ok", null, 0, 0, 0, []], ["err", null, 0, 0, 0, []]],
            variantSize32: 1,
            variantAlign32: 1,
            variantPayloadOffset32: 1,
            variantFlatCount: 1,
            variantPayloadFlatTypes: []
          })
        ],
        resultLowerFns: [],
        hasResultPointer: false,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: null,
        stringEncoding: "utf8",
        getMemoryFn: () => null,
        getReallocFn: void 0,
        importFn: _trampoline13
      }
    );
    let trampoline14 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 14,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline14.manuallyAsync,
        paramLiftFns: [_liftFlatU8],
        resultLowerFns: [],
        hasResultPointer: false,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: null,
        stringEncoding: "utf8",
        getMemoryFn: () => null,
        getReallocFn: void 0,
        importFn: _trampoline14
      }
    );
    let trampoline15 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 15,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline15.manuallyAsync,
        paramLiftFns: [_liftFlatStream({ streamTableIdx: 0, componentIdx: 0 })],
        resultLowerFns: [
          _lowerFlatFuture({
            futureTableIdx: 0,
            futureNestingLevel: 0,
            componentIdx: 0,
            elemMeta: {
              liftFn: _liftFlatResult({
                caseMetas: [["ok", null, 0, 0, 0, []], [
                  "err",
                  _liftFlatEnum({
                    caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                    variantSize32: 1,
                    variantAlign32: 1,
                    variantPayloadOffset32: 1,
                    variantFlatCount: 1
                  }),
                  1,
                  1,
                  1,
                  ["i32"]
                ]],
                variantSize32: 2,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 2,
                variantPayloadFlatTypes: ["i32"]
              }),
              lowerFn: _lowerFlatResult({
                caseMetas: [
                  ["ok", null, 2, 1, 1],
                  [
                    "err",
                    _lowerFlatEnum({
                      caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                      variantSize32: 1,
                      variantAlign32: 1,
                      variantPayloadOffset32: 1,
                      variantFlatCount: 1
                    }),
                    2,
                    1,
                    1
                  ]
                ],
                variantSize32: 2,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 2
              }),
              payloadTypeName: "Result(TypeResultIndex(1))",
              isNone: false,
              isNumeric: false,
              isBorrowed: false,
              isAsyncValue: false,
              flatCount: 2,
              align32: 1,
              size32: 2
            }
          })
        ],
        hasResultPointer: false,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: null,
        stringEncoding: "utf8",
        getMemoryFn: () => null,
        getReallocFn: void 0,
        importFn: _trampoline15
      }
    );
    let trampoline16 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 16,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline16.manuallyAsync,
        paramLiftFns: [_liftFlatStream({ streamTableIdx: 0, componentIdx: 0 })],
        resultLowerFns: [
          _lowerFlatFuture({
            futureTableIdx: 0,
            futureNestingLevel: 0,
            componentIdx: 0,
            elemMeta: {
              liftFn: _liftFlatResult({
                caseMetas: [["ok", null, 0, 0, 0, []], [
                  "err",
                  _liftFlatEnum({
                    caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                    variantSize32: 1,
                    variantAlign32: 1,
                    variantPayloadOffset32: 1,
                    variantFlatCount: 1
                  }),
                  1,
                  1,
                  1,
                  ["i32"]
                ]],
                variantSize32: 2,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 2,
                variantPayloadFlatTypes: ["i32"]
              }),
              lowerFn: _lowerFlatResult({
                caseMetas: [
                  ["ok", null, 2, 1, 1],
                  [
                    "err",
                    _lowerFlatEnum({
                      caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                      variantSize32: 1,
                      variantAlign32: 1,
                      variantPayloadOffset32: 1,
                      variantFlatCount: 1
                    }),
                    2,
                    1,
                    1
                  ]
                ],
                variantSize32: 2,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 2
              }),
              payloadTypeName: "Result(TypeResultIndex(1))",
              isNone: false,
              isNumeric: false,
              isBorrowed: false,
              isAsyncValue: false,
              flatCount: 2,
              align32: 1,
              size32: 2
            }
          })
        ],
        hasResultPointer: false,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: null,
        stringEncoding: "utf8",
        getMemoryFn: () => null,
        getReallocFn: void 0,
        importFn: _trampoline16
      }
    );
    let trampoline17 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 17,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline17.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [_lowerFlatU64],
        hasResultPointer: false,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: null,
        stringEncoding: "utf8",
        getMemoryFn: () => null,
        getReallocFn: void 0,
        importFn: _trampoline17
      }
    );
    let trampoline18 = _suspendingImport(0, _lowerImport.bind(
      null,
      {
        trampolineIdx: 18,
        componentIdx: 0,
        isAsync: true,
        isManualAsync: _trampoline18.manuallyAsync,
        paramLiftFns: [_liftFlatU64],
        resultLowerFns: [],
        hasResultPointer: false,
        funcTypeIsAsync: true,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: null,
        stringEncoding: "utf8",
        getMemoryFn: () => null,
        getReallocFn: void 0,
        importFn: _trampoline18
      }
    ), true, false, false);
    const trampoline19 = futureRead.bind(null, {
      componentIdx: 0,
      memoryIdx: 0,
      getMemoryFn: () => memory0,
      reallocIdx: void 0,
      getReallocFn: void 0,
      stringEncoding: "utf8",
      futureTableIdx: 0,
      elemMeta: {
        liftFn: _liftFlatResult({
          caseMetas: [["ok", null, 0, 0, 0, []], [
            "err",
            _liftFlatEnum({
              caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
              variantSize32: 1,
              variantAlign32: 1,
              variantPayloadOffset32: 1,
              variantFlatCount: 1
            }),
            1,
            1,
            1,
            ["i32"]
          ]],
          variantSize32: 2,
          variantAlign32: 1,
          variantPayloadOffset32: 1,
          variantFlatCount: 2,
          variantPayloadFlatTypes: ["i32"]
        }),
        lowerFn: _lowerFlatResult({
          caseMetas: [
            ["ok", null, 2, 1, 1],
            [
              "err",
              _lowerFlatEnum({
                caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                variantSize32: 1,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 1
              }),
              2,
              1,
              1
            ]
          ],
          variantSize32: 2,
          variantAlign32: 1,
          variantPayloadOffset32: 1,
          variantFlatCount: 2
        }),
        payloadTypeName: "Result(TypeResultIndex(1))",
        isNone: false,
        isNumeric: false,
        isBorrowed: false,
        isAsyncValue: false,
        typedArray: void 0,
        flatCount: 2,
        align32: 1,
        size32: 2
      },
      isAsync: true
    });
    let trampoline20 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 20,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline20.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [_lowerFlatTuple({ elemLowerMetas: [[
          _lowerFlatStream({
            streamTableIdx: 0,
            componentIdx: 0,
            elemMeta: {
              liftFn: _liftFlatU8,
              lowerFn: _lowerFlatU8,
              payloadTypeName: "U8",
              isNone: false,
              isNumeric: true,
              isBorrowed: false,
              isAsyncValue: false,
              typedArray: Uint8Array,
              flatCount: 1,
              align32: 1,
              size32: 1
            }
          }),
          4,
          4
        ], [
          _lowerFlatFuture({
            futureTableIdx: 0,
            futureNestingLevel: 0,
            componentIdx: 0,
            elemMeta: {
              liftFn: _liftFlatResult({
                caseMetas: [["ok", null, 0, 0, 0, []], [
                  "err",
                  _liftFlatEnum({
                    caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                    variantSize32: 1,
                    variantAlign32: 1,
                    variantPayloadOffset32: 1,
                    variantFlatCount: 1
                  }),
                  1,
                  1,
                  1,
                  ["i32"]
                ]],
                variantSize32: 2,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 2,
                variantPayloadFlatTypes: ["i32"]
              }),
              lowerFn: _lowerFlatResult({
                caseMetas: [
                  ["ok", null, 2, 1, 1],
                  [
                    "err",
                    _lowerFlatEnum({
                      caseMetas: [["io", null, 1, 1, 1], ["illegal-byte-sequence", null, 1, 1, 1], ["pipe", null, 1, 1, 1]],
                      variantSize32: 1,
                      variantAlign32: 1,
                      variantPayloadOffset32: 1,
                      variantFlatCount: 1
                    }),
                    2,
                    1,
                    1
                  ]
                ],
                variantSize32: 2,
                variantAlign32: 1,
                variantPayloadOffset32: 1,
                variantFlatCount: 2
              }),
              payloadTypeName: "Result(TypeResultIndex(1))",
              isNone: false,
              isNumeric: false,
              isBorrowed: false,
              isAsyncValue: false,
              flatCount: 2,
              align32: 1,
              size32: 2
            }
          }),
          4,
          4
        ]], size32: 8, align32: 4 })],
        hasResultPointer: true,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: 0,
        stringEncoding: "utf8",
        getMemoryFn: () => memory0,
        getReallocFn: void 0,
        importFn: _trampoline20
      }
    );
    const trampoline21 = streamWrite.bind(null, {
      componentIdx: 0,
      memoryIdx: 0,
      getMemoryFn: () => memory0,
      reallocIdx: void 0,
      getReallocFn: void 0,
      stringEncoding: "utf8",
      isAsync: true,
      streamTableIdx: 0,
      elemMeta: {
        liftFn: _liftFlatU8,
        lowerFn: _lowerFlatU8,
        payloadTypeName: "U8",
        isNone: false,
        isNumeric: true,
        isBorrowed: false,
        isAsyncValue: false,
        typedArray: Uint8Array,
        flatCount: 1,
        align32: 1,
        size32: 1
      }
    });
    const trampoline22Wait = waitableSetWait.bind(null, {
      componentIdx: 0,
      isAsync: false,
      isCancellable: false,
      memoryIdx: 0,
      getMemoryFn: () => memory0
    });
    const trampoline22 = _conditionalSuspending2I32ToI32(
      _suspendingImport(0, (waitableSetRep, resultPtr) => trampoline22Wait(waitableSetRep, resultPtr, true), true),
      _suspendingImport(0, trampoline22Wait)
    );
    const trampoline23 = waitableSetPoll.bind(
      null,
      {
        componentIdx: 0,
        isAsync: false,
        isCancellable: false,
        memoryIdx: 0,
        getMemoryFn: () => memory0
      }
    );
    let trampoline24 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 24,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline24.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [_lowerFlatList({
          elemLowerFn: _lowerFlatTuple({ elemLowerMetas: [[_lowerFlatStringAny, 8, 4], [_lowerFlatStringAny, 8, 4]], size32: 16, align32: 4 }),
          elemSize32: 16,
          elemAlign32: 4
        })],
        hasResultPointer: true,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: 0,
        stringEncoding: "utf8",
        getMemoryFn: () => memory0,
        getReallocFn: () => realloc0,
        importFn: _trampoline24
      }
    );
    let trampoline25 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 25,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline25.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [
          _lowerFlatOption({
            caseMetas: [
              ["none", null, 0, 0, 0],
              ["some", _lowerFlatOwn({
                componentIdx: 0,
                tableIdx: 0,
                lowerFn: function lowerImportedOwnedHost_TerminalInput(obj) {
                  if (!(obj instanceof TerminalInput2)) {
                    throw new TypeError('Resource error: Not a valid "TerminalInput" resource.');
                  }
                  let handle = obj[symbolRscHandle];
                  if (!handle) {
                    const rep2 = (obj[symbolRscRep] ?? ++captureCnt0) >>> 0;
                    captureTable0.set(rep2, obj);
                    handle = rscTableCreateOwn(handleTable0, rep2);
                  }
                  return handle;
                }
              }), 4, 4, 1]
            ],
            variantSize32: 8,
            variantAlign32: 4,
            variantPayloadOffset32: 4,
            variantFlatCount: 2,
            payloadMaybeNull: false
          })
        ],
        hasResultPointer: true,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: 0,
        stringEncoding: "utf8",
        getMemoryFn: () => memory0,
        getReallocFn: void 0,
        importFn: _trampoline25
      }
    );
    let trampoline26 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 26,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline26.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [
          _lowerFlatOption({
            caseMetas: [
              ["none", null, 0, 0, 0],
              ["some", _lowerFlatOwn({
                componentIdx: 0,
                tableIdx: 1,
                lowerFn: function lowerImportedOwnedHost_TerminalOutput(obj) {
                  if (!(obj instanceof TerminalOutput2)) {
                    throw new TypeError('Resource error: Not a valid "TerminalOutput" resource.');
                  }
                  let handle = obj[symbolRscHandle];
                  if (!handle) {
                    const rep2 = (obj[symbolRscRep] ?? ++captureCnt1) >>> 0;
                    captureTable1.set(rep2, obj);
                    handle = rscTableCreateOwn(handleTable1, rep2);
                  }
                  return handle;
                }
              }), 4, 4, 1]
            ],
            variantSize32: 8,
            variantAlign32: 4,
            variantPayloadOffset32: 4,
            variantFlatCount: 2,
            payloadMaybeNull: false
          })
        ],
        hasResultPointer: true,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: 0,
        stringEncoding: "utf8",
        getMemoryFn: () => memory0,
        getReallocFn: void 0,
        importFn: _trampoline26
      }
    );
    let trampoline27 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 27,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline27.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [
          _lowerFlatOption({
            caseMetas: [
              ["none", null, 0, 0, 0],
              ["some", _lowerFlatOwn({
                componentIdx: 0,
                tableIdx: 1,
                lowerFn: function lowerImportedOwnedHost_TerminalOutput(obj) {
                  if (!(obj instanceof TerminalOutput2)) {
                    throw new TypeError('Resource error: Not a valid "TerminalOutput" resource.');
                  }
                  let handle = obj[symbolRscHandle];
                  if (!handle) {
                    const rep2 = (obj[symbolRscRep] ?? ++captureCnt1) >>> 0;
                    captureTable1.set(rep2, obj);
                    handle = rscTableCreateOwn(handleTable1, rep2);
                  }
                  return handle;
                }
              }), 4, 4, 1]
            ],
            variantSize32: 8,
            variantAlign32: 4,
            variantPayloadOffset32: 4,
            variantFlatCount: 2,
            payloadMaybeNull: false
          })
        ],
        hasResultPointer: true,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: 0,
        stringEncoding: "utf8",
        getMemoryFn: () => memory0,
        getReallocFn: void 0,
        importFn: _trampoline27
      }
    );
    let trampoline28 = _lowerImportBackwardsCompat.bind(
      null,
      {
        trampolineIdx: 28,
        componentIdx: 0,
        isAsync: false,
        isManualAsync: _trampoline28.manuallyAsync,
        paramLiftFns: [],
        resultLowerFns: [_lowerFlatRecord({ fieldMetas: [["seconds", _lowerFlatS64, 8, 8], ["nanoseconds", _lowerFlatU32, 4, 4]], size32: 16, align32: 8 })],
        hasResultPointer: true,
        funcTypeIsAsync: false,
        getCallbackFn: () => null,
        getPostReturnFn: () => null,
        isCancellable: false,
        memoryIdx: 0,
        stringEncoding: "utf8",
        getMemoryFn: () => memory0,
        getReallocFn: void 0,
        importFn: _trampoline28
      }
    );
    let _initTask0;
    let _initTaskID0;
    let _initThreadID0;
    try {
      {
        const { task, taskID, threadID } = createNewCurrentImplicitThread({
          componentIdx: 0,
          isAsync: false,
          callingWasmExport: true,
          entryFnName: "<initialize>"
        });
        _initTask0 = task;
        _initTaskID0 = taskID;
        _initThreadID0 = threadID;
        _setGlobalCurrentThreadMeta({ componentIdx: 0, taskID, threadID });
      }
      ({ exports: exports0 } = yield instantiateCore(yield module1));
      ({ exports: exports1 } = yield instantiateCore(yield module0, (_setGlobalCurrentThreadMeta({ componentIdx: 0, taskID: _initTaskID0, threadID: _initThreadID0 }), {
        $root: {
          "[subtask-cancel]": trampoline8,
          "[subtask-drop]": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline9), true), { _jcoMaySuspend: false }),
          "[waitable-join]": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline11), true), { _jcoMaySuspend: false }),
          "[waitable-set-drop]": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline12), true), { _jcoMaySuspend: false }),
          "[waitable-set-new]": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline10), true), { _jcoMaySuspend: false }),
          "[waitable-set-poll]": exports0["5"],
          "[waitable-set-wait]": exports0["4"]
        },
        env: {
          __wasm_get_stack_pointer: contextGet.bind(null, { componentIdx: 0, slot: 0 }),
          __wasm_get_tls_base: Object.assign(exports0["$get-tls-base"], { _jcoMaySuspend: false }),
          __wasm_set_stack_pointer: contextSet.bind(null, { componentIdx: 0, slot: 0 }),
          __wasm_set_tls_base: Object.assign(exports0["$set-tls-base"], { _jcoMaySuspend: false })
        },
        "wasi:cli/environment@0.3.0": {
          "get-environment": exports0["6"]
        },
        "wasi:cli/exit@0.3.0": {
          exit: Object.assign(_guardTrap(0, trampoline13, false), { _jcoMaySuspend: false }),
          "exit-with-code": Object.assign(_guardTrap(0, trampoline14, false), { _jcoMaySuspend: false })
        },
        "wasi:cli/stderr@0.3.0": {
          "write-via-stream": Object.assign(_guardTrap(0, trampoline16, false), { _jcoMaySuspend: false })
        },
        "wasi:cli/stdin@0.3.0": {
          "[async-lower][future-read-1]read-via-stream": exports0["0"],
          "[future-drop-readable-1]read-via-stream": Object.assign(_guardTrap(0, trampoline2, true), { _jcoMaySuspend: false }),
          "[stream-drop-readable-0]read-via-stream": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline1), true), { _jcoMaySuspend: false }),
          "[stream-new-0]read-via-stream": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline0), true), { _jcoMaySuspend: false }),
          "read-via-stream": exports0["1"]
        },
        "wasi:cli/stdout@0.3.0": {
          "[async-lower][future-read-1]write-via-stream": exports0["2"],
          "[future-drop-readable-1]write-via-stream": Object.assign(_guardTrap(0, trampoline2, true), { _jcoMaySuspend: false }),
          "write-via-stream": Object.assign(_guardTrap(0, trampoline15, false), { _jcoMaySuspend: false })
        },
        "wasi:cli/terminal-input@0.3.0": {
          "[resource-drop]terminal-input": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline3), true), { _jcoMaySuspend: false })
        },
        "wasi:cli/terminal-output@0.3.0": {
          "[resource-drop]terminal-output": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline4), true), { _jcoMaySuspend: false })
        },
        "wasi:cli/terminal-stderr@0.3.0": {
          "get-terminal-stderr": exports0["10"]
        },
        "wasi:cli/terminal-stdin@0.3.0": {
          "get-terminal-stdin": exports0["8"]
        },
        "wasi:cli/terminal-stdout@0.3.0": {
          "get-terminal-stdout": exports0["9"]
        },
        "wasi:clocks/monotonic-clock@0.3.0": {
          "[async-lower]wait-for": trampoline18,
          now: Object.assign(_guardTrap(0, trampoline17, false), { _jcoMaySuspend: false })
        },
        "wasi:clocks/system-clock@0.3.0": {
          now: exports0["11"]
        },
        "wasi:filesystem/types@0.3.0": {
          "[async-lower][stream-write-0][method]descriptor.read-via-stream": exports0["3"],
          "[stream-cancel-read-0][method]descriptor.read-via-stream": trampoline5,
          "[stream-cancel-write-0][method]descriptor.read-via-stream": trampoline6,
          "[stream-drop-readable-0][method]descriptor.read-via-stream": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline1), true), { _jcoMaySuspend: false }),
          "[stream-drop-writable-0][method]descriptor.read-via-stream": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline7), true), { _jcoMaySuspend: false })
        }
      })));
      memory0 = exports1.memory;
      realloc0 = (oldPtr, oldSize, align, newSize) => exports0["7"](oldPtr, oldSize, align, newSize) >>> 0;
      try {
        const realloc0Promising = WebAssembly2.promising(exports0["7"]);
        realloc0Async = async (oldPtr, oldSize, align, newSize) => await realloc0Promising(oldPtr, oldSize, align, newSize) >>> 0;
      } catch (err) {
        realloc0Async = realloc0;
      }
      ({ exports: exports2 } = yield instantiateCore(yield module2, (_setGlobalCurrentThreadMeta({ componentIdx: 0, taskID: _initTaskID0, threadID: _initThreadID0 }), {
        actual: {
          "0": Object.assign(_guardTrap(0, trampoline19, true), { _jcoMaySuspend: false }),
          "1": Object.assign(_guardTrap(0, trampoline20, false), { _jcoMaySuspend: false }),
          "10": Object.assign(_guardTrap(0, trampoline27, false), { _jcoMaySuspend: false }),
          "11": Object.assign(_guardTrap(0, trampoline28, false), { _jcoMaySuspend: false }),
          "2": Object.assign(_guardTrap(0, trampoline19, true), { _jcoMaySuspend: false }),
          "3": Object.assign(_guardTrap(0, trampoline21, true), { _jcoMaySuspend: false }),
          "4": trampoline22,
          "5": Object.assign(_guardTrap(0, _guardMayLeave(0, trampoline23), true), { _jcoMaySuspend: false }),
          "6": Object.assign(_guardTrap(0, trampoline24, false), { _jcoMaySuspend: false }),
          "7": Object.assign(exports1.cabi_realloc, { _jcoMaySuspend: false }),
          "8": Object.assign(_guardTrap(0, trampoline25, false), { _jcoMaySuspend: false }),
          "9": Object.assign(_guardTrap(0, trampoline26, false), { _jcoMaySuspend: false })
        },
        main: {
          __wasm_task_hook: exports1.__wasm_task_hook,
          _initialize: Object.assign(exports1._initialize, { _jcoMaySuspend: false }),
          "cabi_post_jrender:runtime/drawlist@0.1.0#advances": Object.assign(exports1["cabi_post_jrender:runtime/drawlist@0.1.0#advances"], { _jcoMaySuspend: false }),
          "cabi_post_jrender:runtime/drawlist@0.1.0#buf": Object.assign(exports1["cabi_post_jrender:runtime/drawlist@0.1.0#advances"], { _jcoMaySuspend: false }),
          "cabi_post_jrender:runtime/drawlist@0.1.0#rich": Object.assign(exports1["cabi_post_jrender:runtime/drawlist@0.1.0#rich"], { _jcoMaySuspend: false }),
          "cabi_post_jrender:runtime/drawlist@0.1.0#wrap": Object.assign(exports1["cabi_post_jrender:runtime/drawlist@0.1.0#advances"], { _jcoMaySuspend: false }),
          "cabi_post_jrender:runtime/runtime@0.1.0#buf": Object.assign(exports1["cabi_post_jrender:runtime/drawlist@0.1.0#advances"], { _jcoMaySuspend: false }),
          cabi_realloc: Object.assign(exports1.cabi_realloc, { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#advances": exports1["jrender:runtime/drawlist@0.1.0#advances"],
          "jrender:runtime/drawlist@0.1.0#buf": exports1["jrender:runtime/drawlist@0.1.0#buf"],
          "jrender:runtime/drawlist@0.1.0#buf-len": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#buf-len"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#clean": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#clean"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#compact": exports1["jrender:runtime/drawlist@0.1.0#compact"],
          "jrender:runtime/drawlist@0.1.0#create": exports1["jrender:runtime/drawlist@0.1.0#create"],
          "jrender:runtime/drawlist@0.1.0#drag-threshold": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#drag-threshold"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#events-clear": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#events-clear"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#fit": exports1["jrender:runtime/drawlist@0.1.0#fit"],
          "jrender:runtime/drawlist@0.1.0#font": exports1["jrender:runtime/drawlist@0.1.0#font"],
          "jrender:runtime/drawlist@0.1.0#font-metrics": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#font-metrics"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#free": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#free"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#glyph-cp": exports1["jrender:runtime/drawlist@0.1.0#glyph-cp"],
          "jrender:runtime/drawlist@0.1.0#has-glyph": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#has-glyph"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#hit": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#hit"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#key": exports1["jrender:runtime/drawlist@0.1.0#key"],
          "jrender:runtime/drawlist@0.1.0#load": exports1["jrender:runtime/drawlist@0.1.0#load"],
          "jrender:runtime/drawlist@0.1.0#measure": exports1["jrender:runtime/drawlist@0.1.0#measure"],
          "jrender:runtime/drawlist@0.1.0#mem-pages": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#mem-pages"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#node-flags": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#node-flags"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#patch": exports1["jrender:runtime/drawlist@0.1.0#patch"],
          "jrender:runtime/drawlist@0.1.0#pointer": exports1["jrender:runtime/drawlist@0.1.0#pointer"],
          "jrender:runtime/drawlist@0.1.0#pointer2": exports1["jrender:runtime/drawlist@0.1.0#pointer2"],
          "jrender:runtime/drawlist@0.1.0#resize": exports1["jrender:runtime/drawlist@0.1.0#resize"],
          "jrender:runtime/drawlist@0.1.0#rich": exports1["jrender:runtime/drawlist@0.1.0#rich"],
          "jrender:runtime/drawlist@0.1.0#scene-flags": Object.assign(exports1["jrender:runtime/drawlist@0.1.0#scene-flags"], { _jcoMaySuspend: false }),
          "jrender:runtime/drawlist@0.1.0#scroll": exports1["jrender:runtime/drawlist@0.1.0#scroll"],
          "jrender:runtime/drawlist@0.1.0#scroll-at": exports1["jrender:runtime/drawlist@0.1.0#scroll-at"],
          "jrender:runtime/drawlist@0.1.0#scroll-x": exports1["jrender:runtime/drawlist@0.1.0#scroll-x"],
          "jrender:runtime/drawlist@0.1.0#scroll-y": exports1["jrender:runtime/drawlist@0.1.0#scroll-y"],
          "jrender:runtime/drawlist@0.1.0#wheel": exports1["jrender:runtime/drawlist@0.1.0#wheel"],
          "jrender:runtime/drawlist@0.1.0#wrap": exports1["jrender:runtime/drawlist@0.1.0#wrap"],
          "jrender:runtime/runtime@0.1.0#aspect": Object.assign(exports1["jrender:runtime/runtime@0.1.0#aspect"], { _jcoMaySuspend: false }),
          "jrender:runtime/runtime@0.1.0#buf": exports1["jrender:runtime/runtime@0.1.0#buf"],
          "jrender:runtime/runtime@0.1.0#buf-len": Object.assign(exports1["jrender:runtime/runtime@0.1.0#buf-len"], { _jcoMaySuspend: false }),
          "jrender:runtime/runtime@0.1.0#clicks": Object.assign(exports1["jrender:runtime/runtime@0.1.0#clicks"], { _jcoMaySuspend: false }),
          "jrender:runtime/runtime@0.1.0#frame": exports1["jrender:runtime/runtime@0.1.0#frame"],
          "jrender:runtime/runtime@0.1.0#load": exports1["jrender:runtime/runtime@0.1.0#load"],
          "jrender:runtime/runtime@0.1.0#pointer": exports1["jrender:runtime/runtime@0.1.0#pointer"],
          "jrender:runtime/runtime@0.1.0#reduced": exports1["jrender:runtime/runtime@0.1.0#reduced"],
          "jrender:runtime/runtime@0.1.0#resize": exports1["jrender:runtime/runtime@0.1.0#resize"],
          "jrender:runtime/runtime@0.1.0#seek": exports1["jrender:runtime/runtime@0.1.0#seek"],
          "jrender:runtime/runtime@0.1.0#visible": Object.assign(exports1["jrender:runtime/runtime@0.1.0#visible"], { _jcoMaySuspend: false })
        },
        shim: {
          $imports: exports0.$imports
        }
      })));
      realloc1 = (oldPtr, oldSize, align, newSize) => exports2.hook48(oldPtr, oldSize, align, newSize) >>> 0;
      try {
        const realloc1Promising = WebAssembly2.promising(exports2.hook48);
        realloc1Async = async (oldPtr, oldSize, align, newSize) => await realloc1Promising(oldPtr, oldSize, align, newSize) >>> 0;
      } catch (err) {
        realloc1Async = realloc1;
      }
      postReturn0 = exports2.hook38;
      try {
        postReturn0Async = WebAssembly2.promising(exports2.hook38);
      } catch (err) {
        postReturn0Async = exports2.hook38;
      }
      postReturn1 = exports2.hook3;
      try {
        postReturn1Async = WebAssembly2.promising(exports2.hook3);
      } catch (err) {
        postReturn1Async = exports2.hook3;
      }
      postReturn2 = exports2.hook35;
      try {
        postReturn2Async = WebAssembly2.promising(exports2.hook35);
      } catch (err) {
        postReturn2Async = exports2.hook35;
      }
      postReturn3 = exports2.hook1;
      try {
        postReturn3Async = WebAssembly2.promising(exports2.hook1);
      } catch (err) {
        postReturn3Async = exports2.hook1;
      }
      postReturn4 = exports2.hook27;
      try {
        postReturn4Async = WebAssembly2.promising(exports2.hook27);
      } catch (err) {
        postReturn4Async = exports2.hook27;
      }
      registerGlobalMemoryForComponent({
        componentIdx: 0,
        memoryIdx: 0,
        memory: memory0
      });
    } finally {
      _clearCurrentTask({ componentIdx: 0, taskID: _initTaskID0, threadID: _initThreadID0 });
      if (_initTask0) {
        _initTask0.resolve([]);
        _initTask0.exit({ skipExclusiveLockCheck: true });
      }
    }
    exports2Hook42 = WebAssembly2.promising(exports2.hook42);
    exports2Hook45 = WebAssembly2.promising(exports2.hook45);
    exports2Hook41 = WebAssembly2.promising(exports2.hook41);
    exports2Hook44 = WebAssembly2.promising(exports2.hook44);
    exports2Hook43 = WebAssembly2.promising(exports2.hook43);
    exports2Hook47 = WebAssembly2.promising(exports2.hook47);
    exports2Hook46 = WebAssembly2.promising(exports2.hook46);
    exports2Hook36 = WebAssembly2.promising(exports2.hook36);
    exports2Hook40 = WebAssembly2.promising(exports2.hook40);
    exports2Hook39 = WebAssembly2.promising(exports2.hook39);
    exports2Hook37 = WebAssembly2.promising(exports2.hook37);
    exports2Hook7 = WebAssembly2.promising(exports2.hook7);
    exports2Hook13 = WebAssembly2.promising(exports2.hook13);
    exports2Hook18 = WebAssembly2.promising(exports2.hook18);
    exports2Hook22 = WebAssembly2.promising(exports2.hook22);
    exports2Hook25 = WebAssembly2.promising(exports2.hook25);
    exports2Hook6 = WebAssembly2.promising(exports2.hook6);
    exports2Hook23 = WebAssembly2.promising(exports2.hook23);
    exports2Hook24 = WebAssembly2.promising(exports2.hook24);
    exports2Hook8 = WebAssembly2.promising(exports2.hook8);
    exports2Hook33 = WebAssembly2.promising(exports2.hook33);
    exports2Hook17 = WebAssembly2.promising(exports2.hook17);
    exports2Hook29 = WebAssembly2.promising(exports2.hook29);
    exports2Hook31 = WebAssembly2.promising(exports2.hook31);
    exports2Hook32 = WebAssembly2.promising(exports2.hook32);
    exports2Hook30 = WebAssembly2.promising(exports2.hook30);
    exports2Hook21 = WebAssembly2.promising(exports2.hook21);
    exports2Hook16 = WebAssembly2.promising(exports2.hook16);
    exports2Hook28 = WebAssembly2.promising(exports2.hook28);
    exports2Hook5 = WebAssembly2.promising(exports2.hook5);
    exports2Hook9 = WebAssembly2.promising(exports2.hook9);
    exports2Hook4 = WebAssembly2.promising(exports2.hook4);
    exports2Hook2 = WebAssembly2.promising(exports2.hook2);
    exports2Hook11 = WebAssembly2.promising(exports2.hook11);
    exports2Hook19 = WebAssembly2.promising(exports2.hook19);
    exports2Hook10 = WebAssembly2.promising(exports2.hook10);
    exports2Hook12 = WebAssembly2.promising(exports2.hook12);
    exports2Hook15 = WebAssembly2.promising(exports2.hook15);
    exports2Hook14 = WebAssembly2.promising(exports2.hook14);
    exports2Hook34 = WebAssembly2.promising(exports2.hook34);
    exports2Hook0 = WebAssembly2.promising(exports2.hook0);
    exports2Hook26 = WebAssembly2.promising(exports2.hook26);
    exports2Hook20 = WebAssembly2.promising(exports2.hook20);
    const drawlist010 = {
      advances,
      buf: buf$1,
      bufLen: bufLen$1,
      clean,
      compact,
      create,
      dragThreshold,
      eventsClear,
      fit,
      font,
      fontMetrics,
      free,
      glyphCp,
      hasGlyph,
      hit,
      key,
      load: load$1,
      measure,
      memPages,
      nodeFlags,
      patch,
      pointer: pointer$1,
      pointer2,
      resize: resize$1,
      rich,
      sceneFlags,
      scroll,
      scrollAt,
      scrollX,
      scrollY,
      wheel,
      wrap
    };
    const runtime010 = {
      aspect,
      buf: buf2,
      bufLen,
      clicks,
      frame,
      load,
      pointer,
      reduced,
      resize,
      seek,
      visible
    };
    return { drawlist: drawlist010, runtime: runtime010, "jrender:runtime/drawlist@0.1.0": drawlist010, "jrender:runtime/runtime@0.1.0": runtime010 };
  })();
  let promise, resolve, reject;
  function normalizeInstantiationError(e) {
    if (typeof WebAssembly2 !== "undefined" && typeof WebAssembly2.SuspendError === "function" && e instanceof WebAssembly2.SuspendError) {
      return new WebAssembly2.RuntimeError("cannot block a synchronous task before returning");
    }
    return e;
  }
  function runNext(value) {
    try {
      let done;
      do {
        ({ value, done } = gen.next(value));
      } while (!(value instanceof Promise) && !done);
      if (done) {
        if (resolve) return resolve(value);
        else return value;
      }
      if (!promise) promise = new Promise((_resolve, _reject) => (resolve = _resolve, reject = _reject));
      value.then((nextVal) => done ? resolve() : runNext(nextVal), (e) => reject(normalizeInstantiationError(e)));
    } catch (e) {
      e = normalizeInstantiationError(e);
      if (reject) reject(e);
      else throw e;
    }
  }
  const maybeSyncReturn = runNext(null);
  return promise || maybeSyncReturn;
}

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli.js
var cli_exports = {};
__export(cli_exports, {
  _setArgs: () => _setArgs,
  _setCwd: () => _setCwd2,
  _setEnv: () => _setEnv,
  _setRun: () => _setRun,
  _setStderr: () => _setStderr,
  _setStdin: () => _setStdin,
  _setStdout: () => _setStdout,
  environment: () => environment_default,
  exit: () => exit_default,
  run: () => run_default,
  stderr: () => stderr_default,
  stdin: () => stdin_default,
  stdout: () => stdout_default,
  terminalInput: () => terminal_input_default,
  terminalOutput: () => terminal_output_default,
  terminalStderr: () => terminal_stderr_default,
  terminalStdin: () => terminal_stdin_default,
  terminalStdout: () => terminal_stdout_default
});

// node_modules/@bytecodealliance/preview2-shim/dist/browser/common.js
var MAX_U64 = (1n << 64n) - 1n;
function checkedU64(value, name) {
  if (typeof value !== "bigint" || value < 0n || value > MAX_U64) {
    throw new TypeError(`${name} must be a valid u64`);
  }
  return value;
}
function checkedU64AsNumber(value, name) {
  checkedU64(value, name);
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`${name} exceeds JavaScript's safe integer range`);
  }
  return Number(value);
}

// node_modules/@bytecodealliance/preview2-shim/dist/browser/io.js
var id = 0;
var symbolDispose = Symbol.dispose || /* @__PURE__ */ Symbol.for("dispose");
var checkedLength = (len, name = "length") => checkedU64AsNumber(len, name);
function closed() {
  throw { tag: "closed" };
}
var InputStream = class _InputStream {
  id;
  handler;
  #open = true;
  #children = /* @__PURE__ */ new Set();
  static _create(handler2) {
    const stream = new _InputStream();
    if (!handler2) {
      console.trace("no handler");
    }
    stream.id = ++id;
    stream.handler = handler2;
    return stream;
  }
  read(len) {
    checkedLength(len);
    if (!this.#open) {
      closed();
    }
    if (this.handler.read) {
      return this.handler.read.call(this, len);
    }
    return this.handler.blockingRead.call(this, len);
  }
  blockingRead(len) {
    checkedLength(len);
    if (!this.#open) {
      closed();
    }
    return this.handler.blockingRead.call(this, len);
  }
  skip(len) {
    checkedLength(len);
    if (!this.#open) {
      closed();
    }
    if (this.handler.skip) {
      return this.handler.skip.call(this, len);
    }
    if (this.handler.read) {
      const bytes = this.handler.read.call(this, len);
      return BigInt(bytes.byteLength);
    }
    return this.blockingSkip.call(this, len);
  }
  blockingSkip(len) {
    checkedLength(len);
    if (!this.#open) {
      closed();
    }
    if (this.handler.blockingSkip) {
      return this.handler.blockingSkip.call(this, len);
    }
    const bytes = this.handler.blockingRead.call(this, len);
    return BigInt(bytes.byteLength);
  }
  subscribe() {
    if (!this.#open) {
      return pollableCreate();
    }
    const pollable = this.handler.subscribe ? this.handler.subscribe.call(this) : pollableCreate();
    if (pollable instanceof Pollable) {
      this.#children.add(pollable);
      pollable._onDispose(() => this.#children.delete(pollable));
    }
    return pollable;
  }
  [symbolDispose]() {
    if (!this.#open) {
      return;
    }
    this.#open = false;
    for (const child of this.#children) {
      child._invalidate();
    }
    this.#children.clear();
    if (this.handler.drop) {
      this.handler.drop.call(this);
    }
  }
};
var inputStreamCreate = InputStream._create;
delete InputStream._create;
var OutputStream = class _OutputStream {
  id;
  open;
  handler;
  #permit = 0n;
  #children = /* @__PURE__ */ new Set();
  static _create(handler2) {
    const stream = new _OutputStream();
    if (!handler2) {
      console.trace("no handler");
    }
    stream.id = ++id;
    stream.open = true;
    stream.handler = handler2;
    return stream;
  }
  checkWrite() {
    if (!this.open) {
      closed();
    }
    if (this.handler.checkWrite) {
      const permit = this.handler.checkWrite.call(this);
      checkedLength(permit, "write permit");
      this.#permit = permit;
      return permit;
    }
    this.#permit = 1000000n;
    return this.#permit;
  }
  write(buf2) {
    if (!this.open) {
      closed();
    }
    if (BigInt(buf2.byteLength) > this.#permit) {
      throw new Error("write exceeds the permit returned by checkWrite");
    }
    this.#permit -= BigInt(buf2.byteLength);
    this.handler.write.call(this, buf2);
  }
  blockingWriteAndFlush(buf2) {
    if (!this.open) {
      closed();
    }
    if (buf2.byteLength > 4096) {
      throw new RangeError("blockingWriteAndFlush accepts at most 4096 bytes");
    }
    if (this.handler.blockingWriteAndFlush) {
      return this.handler.blockingWriteAndFlush.call(this, buf2);
    }
    this.handler.write.call(this, buf2);
    if (this.handler.blockingFlush) {
      this.handler.blockingFlush.call(this);
    } else {
      this.handler.flush?.call(this);
    }
  }
  flush() {
    if (!this.open) {
      closed();
    }
    this.#permit = 0n;
    if (this.handler.flush) {
      this.handler.flush.call(this);
    }
  }
  blockingFlush() {
    if (!this.open) {
      closed();
    }
    if (this.handler.blockingFlush) {
      this.handler.blockingFlush.call(this);
    } else {
      this.handler.flush?.call(this);
    }
  }
  writeZeroes(len) {
    const length = checkedLength(len);
    if (len > this.#permit) {
      throw new Error("write exceeds the permit returned by checkWrite");
    }
    this.write.call(this, new Uint8Array(length));
  }
  blockingWriteZeroesAndFlush(len) {
    const length = checkedLength(len);
    if (length > 4096) {
      throw new RangeError("blockingWriteZeroesAndFlush accepts at most 4096 bytes");
    }
    this.blockingWriteAndFlush.call(this, new Uint8Array(length));
  }
  splice(src, len) {
    const spliceLen = Math.min(checkedLength(len), Number(this.checkWrite.call(this)));
    const bytes = src.read(BigInt(spliceLen));
    this.write.call(this, bytes);
    return BigInt(bytes.byteLength);
  }
  blockingSplice(src, len) {
    const spliceLen = Math.min(checkedLength(len), Number(this.checkWrite.call(this)));
    const bytes = src.blockingRead(BigInt(spliceLen));
    this.write.call(this, bytes);
    return BigInt(bytes.byteLength);
  }
  subscribe() {
    if (!this.open) {
      return pollableCreate();
    }
    const pollable = this.handler.subscribe ? this.handler.subscribe.call(this) : pollableCreate();
    if (pollable instanceof Pollable) {
      this.#children.add(pollable);
      pollable._onDispose(() => this.#children.delete(pollable));
    }
    return pollable;
  }
  [symbolDispose]() {
    if (!this.open) {
      return;
    }
    this.open = false;
    this.#permit = 0n;
    for (const child of this.#children) {
      child._invalidate();
    }
    this.#children.clear();
    this.handler.drop?.call(this);
  }
};
var outputStreamCreate = OutputStream._create;
delete OutputStream._create;
var Pollable = class _Pollable {
  #source = { ready: () => true, wait: () => Promise.resolve() };
  #invalid = false;
  #disposed = false;
  #wait = null;
  #disposeCallbacks = [];
  #wakeUnusable;
  #unusable = new Promise((resolve) => this.#wakeUnusable = resolve);
  static _create(source) {
    const pollable = new _Pollable();
    if (source instanceof Promise) {
      let ready = false;
      const wait = source.then(() => {
        ready = true;
      }, () => {
        ready = true;
      });
      pollable.#source = { ready: () => ready, wait: () => wait };
    } else if (source) {
      pollable.#source = source;
    }
    return pollable;
  }
  ready() {
    this.#assertUsable();
    return this.#source.ready();
  }
  block() {
    this.#assertUsable();
    if (this.#source.ready()) {
      return Promise.resolve();
    }
    if (!this.#wait) {
      this.#wait = Promise.race([
        Promise.resolve(this.#source.wait()),
        this.#unusable.then(() => this.#assertUsable())
      ]).finally(() => {
        this.#wait = null;
      });
    }
    return this.#wait;
  }
  _onDispose(callback) {
    if (this.#disposed) {
      callback();
    } else {
      this.#disposeCallbacks.push(callback);
    }
  }
  _invalidate() {
    if (this.#invalid || this.#disposed) {
      return;
    }
    this.#invalid = true;
    this.#wakeUnusable();
  }
  #assertUsable() {
    if (this.#disposed) {
      throw new Error("pollable has been disposed");
    }
    if (this.#invalid) {
      throw new Error("pollable's parent resource has been disposed");
    }
  }
  [symbolDispose]() {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.#wakeUnusable();
    for (const callback of this.#disposeCallbacks.splice(0)) {
      callback();
    }
  }
};
var pollableCreate = Pollable._create;
delete Pollable._create;

// node_modules/@bytecodealliance/preview2-shim/dist/browser/config.js
var _cwd = "/";
function _setCwd(cwd) {
  _cwd = cwd;
}

// node_modules/@bytecodealliance/preview2-shim/dist/browser/environment.js
var _env = [];
var _args = [];
var _cwd2 = "/";
function _setEnv(envObj) {
  _env = Object.entries(envObj);
}
function _setArgs(args) {
  _args = args;
}
var environment = {
  getEnvironment() {
    return _env;
  },
  getArguments() {
    return _args;
  },
  initialCwd() {
    return _cwd2;
  }
};

// node_modules/@bytecodealliance/preview2-shim/dist/browser/cli.js
var symbolDispose2 = Symbol.dispose ?? /* @__PURE__ */ Symbol.for("dispose");
var ComponentExit = class extends Error {
  exitError = true;
  code;
  constructor(code) {
    super(`Component exited ${code === 0 ? "successfully" : "with error"}`);
    this.code = code;
  }
};
function createExit(onExit) {
  return {
    exit(status) {
      const code = status.tag === "err" ? 1 : 0;
      onExit?.(code);
      throw new ComponentExit(code);
    },
    // @ts-expect-error - Available only wasi-cli v0.2.12
    exitWithCode(code) {
      onExit?.(code);
      throw new ComponentExit(code);
    }
  };
}
var exit = createExit();
function _setStdin(handler2) {
  stdinStream.handler = handler2;
}
function _setStderr(handler2) {
  stderrStream.handler = handler2;
}
function _setStdout(handler2) {
  stdoutStream.handler = handler2;
}
var stdinStream = inputStreamCreate({
  blockingRead() {
    throw { tag: "closed" };
  },
  subscribe() {
    return pollableCreate();
  },
  [symbolDispose2]() {
  }
});
function consoleStream(writeLine) {
  const decoder = new TextDecoder();
  let pending = "";
  const emitCompleteLines = () => {
    const lines = pending.split("\n");
    pending = lines.pop();
    for (const line of lines) {
      writeLine(line.endsWith("\r") ? line.slice(0, -1) : line);
    }
  };
  const flush = () => {
    pending += decoder.decode();
    if (pending) {
      writeLine(pending);
    }
    pending = "";
  };
  return {
    write(contents) {
      pending += decoder.decode(contents, { stream: true });
      emitCompleteLines();
    },
    flush,
    blockingFlush() {
      this.flush?.();
    },
    // OutputStream marks itself closed before calling the handler's drop.
    drop: flush
  };
}
var stdoutStream = outputStreamCreate(consoleStream((line) => console.log(line)));
var stderrStream = outputStreamCreate(consoleStream((line) => console.error(line)));
var stdin = {
  getStdin() {
    return stdinStream;
  }
};
var stdout = {
  getStdout() {
    return stdoutStream;
  }
};
var stderr = {
  getStderr() {
    return stderrStream;
  }
};
var terminalStderr = {
  getTerminalStderr() {
    return void 0;
  }
};
var terminalStdin = {
  getTerminalStdin() {
    return void 0;
  }
};
var terminalStdout = {
  getTerminalStdout() {
    return void 0;
  }
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/environment.js
var initialCwd = environment.initialCwd();
function _setCwd2(cwd) {
  initialCwd = cwd;
  _setCwd(cwd);
}
function getEnvironment() {
  return environment.getEnvironment();
}
function getArguments() {
  return environment.getArguments();
}
function getInitialCwd() {
  return initialCwd;
}
var environment_default = {
  getEnvironment,
  getArguments,
  getInitialCwd
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/exit.js
var exitWithCodeV2 = exit;
function exit2(status) {
  exit.exit(status);
}
function exitWithCode(statusCode) {
  exitWithCodeV2.exitWithCode(statusCode);
}
var exit_default = {
  exit: exit2,
  exitWithCode
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/run.js
var handler;
async function run() {
  if (!handler) {
    throw new Error("wasi:cli/run import is not configured");
  }
  await handler();
}
function _setRun(next) {
  const previous = handler;
  handler = next;
  return previous;
}
var run_default = {
  run
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/streams.js
var BYTE_CHUNK_SIZE = 64 * 1024;
var P2_WRITE_CHUNK_SIZE = 4096;
function byteChunk(value) {
  if (value instanceof Uint8Array) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  if (Array.isArray(value)) {
    return Uint8Array.from(value);
  }
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new RangeError(`invalid byte stream value: ${value}`);
    }
    return Uint8Array.of(value);
  }
  if (typeof value === "string") {
    return new TextEncoder().encode(value);
  }
  throw new TypeError("byte stream values must be bytes or byte arrays");
}
function isIteratorResult(value) {
  return value !== null && typeof value === "object" && "done" in value;
}
async function* byteChunks(data) {
  const stream = data;
  if (typeof stream.read === "function") {
    while (true) {
      const value = await stream.read({ count: BYTE_CHUNK_SIZE });
      if (isIteratorResult(value)) {
        if (value.done) {
          return;
        }
        yield byteChunk(value.value);
      } else if (value === null) {
        return;
      } else {
        yield byteChunk(value);
      }
    }
  }
  if (typeof stream[Symbol.asyncIterator] === "function") {
    for await (const value of stream) {
      yield byteChunk(value);
    }
    return;
  }
  throw new TypeError("byte stream must provide read() or [Symbol.asyncIterator]()");
}
async function writeToPreview2Output(data, output) {
  for await (const bytes of byteChunks(data)) {
    for (let offset = 0; offset < bytes.byteLength; offset += P2_WRITE_CHUNK_SIZE) {
      output.blockingWriteAndFlush(bytes.subarray(offset, offset + P2_WRITE_CHUNK_SIZE));
    }
  }
  output.blockingFlush();
}
function readableFromPreview2Input(input, errorCode) {
  let resolveResult = () => {
  };
  const result = new Promise((resolve) => resolveResult = resolve);
  let settled = false;
  const settle = (value) => {
    if (!settled) {
      settled = true;
      resolveResult(value);
    }
  };
  const readable = new ReadableStream({
    async pull(controller) {
      try {
        const bytes = await input.blockingRead(BigInt(BYTE_CHUNK_SIZE));
        for (const byte of bytes) {
          controller.enqueue(byte);
        }
      } catch (error) {
        if (error?.tag === "closed") {
          controller.close();
          settle({ tag: "ok", val: void 0 });
          return;
        }
        settle({ tag: "err", val: errorCode(error) });
        controller.error(error);
      }
    },
    cancel() {
      settle({ tag: "ok", val: void 0 });
    }
  });
  return [readable, result];
}
function preview2StreamErrorCode(error) {
  const code = error?.code;
  if (code === "EPIPE" || code === "ERR_STREAM_PREMATURE_CLOSE") {
    return "pipe";
  }
  if (code === "ERR_ENCODING_INVALID_ENCODED_DATA") {
    return "illegal-byte-sequence";
  }
  return "io";
}

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/stderr.js
async function writeViaStream(data) {
  try {
    await writeToPreview2Output(data, stderr.getStderr());
    return { tag: "ok", val: void 0 };
  } catch (error) {
    return { tag: "err", val: preview2StreamErrorCode(error) };
  }
}
var stderr_default = {
  writeViaStream
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/stdin.js
function readViaStream() {
  return readableFromPreview2Input(stdin.getStdin(), () => "io");
}
var stdin_default = {
  readViaStream
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/stdout.js
async function writeViaStream2(data) {
  try {
    await writeToPreview2Output(data, stdout.getStdout());
    return { tag: "ok", val: void 0 };
  } catch (error) {
    return { tag: "err", val: preview2StreamErrorCode(error) };
  }
}
var stdout_default = {
  writeViaStream: writeViaStream2
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/terminal-input.js
var TerminalInput = class {
};
var terminal_input_default = {
  TerminalInput
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/terminal-output.js
var TerminalOutput = class {
};
var terminal_output_default = {
  TerminalOutput
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/terminal-stderr.js
function getTerminalStderr() {
  return terminalStderr.getTerminalStderr();
}
var terminal_stderr_default = {
  getTerminalStderr
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/terminal-stdin.js
function getTerminalStdin() {
  return terminalStdin.getTerminalStdin();
}
var terminal_stdin_default = {
  getTerminalStdin
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/cli/terminal-stdout.js
function getTerminalStdout() {
  return terminalStdout.getTerminalStdout();
}
var terminal_stdout_default = {
  getTerminalStdout
};

// node_modules/@bytecodealliance/preview2-shim/dist/browser/clocks.js
var MAX_TIMEOUT_MS = 2147483647;
function timeout(durationNs) {
  let remainingMs = Number((durationNs + 999999n) / 1000000n);
  return new Promise((resolve) => {
    const next = () => {
      if (remainingMs <= 0) {
        resolve();
        return;
      }
      const delay = Math.min(remainingMs, MAX_TIMEOUT_MS);
      remainingMs -= delay;
      setTimeout(next, delay);
    };
    next();
  });
}
var monotonicClock = {
  resolution() {
    return BigInt(1e6);
  },
  now() {
    return BigInt(Math.floor(performance.now() * 1e6));
  },
  subscribeInstant(instant) {
    instant = checkedU64(instant, "instant");
    const now3 = monotonicClock.now();
    if (instant <= now3) {
      return pollableCreate();
    }
    return monotonicClock.subscribeDuration(instant - now3);
  },
  subscribeDuration(duration) {
    duration = checkedU64(duration, "duration");
    if (duration === 0n) {
      return pollableCreate();
    }
    return pollableCreate(timeout(duration));
  }
};
var wallClock = {
  now() {
    let now3 = Date.now();
    const seconds = BigInt(Math.floor(now3 / 1e3));
    const nanoseconds = now3 % 1e3 * 1e6;
    return { seconds, nanoseconds };
  },
  resolution() {
    return { seconds: 0n, nanoseconds: 1e6 };
  }
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/clocks/monotonic-clock.js
function now() {
  return monotonicClock.now();
}
function getResolution() {
  return monotonicClock.resolution();
}
function waitUntil(when) {
  const pollable = monotonicClock.subscribeInstant(when);
  if (!pollable.ready()) {
    return pollable.block();
  }
}
function waitFor(howLong) {
  const pollable = monotonicClock.subscribeDuration(howLong);
  if (!pollable.ready()) {
    return pollable.block();
  }
}
var monotonic_clock_default = {
  now,
  getResolution,
  waitUntil,
  waitFor
};

// node_modules/@bytecodealliance/preview3-shim/dist/browser/clocks/system-clock.js
function now2() {
  return wallClock.now();
}
function getResolution2() {
  const resolution = wallClock.resolution();
  return resolution.seconds * 1000000000n + BigInt(resolution.nanoseconds);
}
var system_clock_default = {
  now: now2,
  getResolution: getResolution2
};

// browser_modules.json
var browser_modules_default = { "jrender_runtime_wasip3.conditional-suspending-1-i32-to-i32.wasm": "AGFzbQEAAAABBgFgAX8BfwIRAgAEZmFzdAAAAARzbG93AAADAgEABwcBA3J1bgACChkBFwEBfyAAEAAiAUF+RwR/IAEFIAAQAQsL", "jrender_runtime_wasip3.conditional-suspending-2-i32-to-i32.wasm": "AGFzbQEAAAABBwFgAn9/AX8CEQIABGZhc3QAAAAEc2xvdwAAAwIBAAcHAQNydW4AAgodARsBAX8gACABEAAiAkF/RwR/IAIFIAAgARABCws=", "jrender_runtime_wasip3.core.wasm": "AGFzbQEAAAABmwRIYAN/f38Bf2ACf38Bf2ACf38AYAF/AGABfwF/YAZ/f39/f38Bf2AAAX9gAAF+YAF+AX9gAABgBH9/f38Bf2AEf31/fwF/YAJ/fQF/YAR/f39/AGADfX19AX9gAn99AGAGf319f39/AX9gBH99fX8Bf2ACf38BfWADf319AX9gBH99f38BfWACf30BfWAFf399fX8Bf2AHf399fX9/fwF/YAR/fX19AX9gBH9/fX0Bf2AFf319fX0Bf2AHf319f39/fwF/YAV/fX1/fwF/YAABfWABfAF/YAJ/fAF/YAZ/f319fX8Bf2AHf39/fX19fwBgA39/fwBgBX9/f39/AX9gBX9/f39/AGAGf39/f39/AGAEf39/fQBgBH9/fX8AYAV/f399fwBgAX8BfWAEfX9/fwF9YAN/f38BfWAFf39/f30AYAV/f39/fQF/YAd/f39/fX9/AGAHf319fX19fQBgB39/f399fX8BfWAEf399fQBgBH9/f30BfWAFf39/f30BfWACf38BfGAHf39/f398fABgBX9/fX19AGAIf39/f39/f38AYAN/f30Bf2AIf39/f319f38AYAZ/f399fX0Bf2AHf39/fX19fQBgBX9+fn5+AGAEfX19fwF/YAN/f34Bf2AEf39+fwF/YAV/f39+fwF/YAF9AX1gAn19AX1gAXwBfWACfX8Bf2ACfHwBfGACfX8BfWACfH8BfALtDSQDZW52E19fd2FzbV9zZXRfdGxzX2Jhc2UAAwNlbnYTX193YXNtX2dldF90bHNfYmFzZQAGA2VudhhfX3dhc21fZ2V0X3N0YWNrX3BvaW50ZXIABgNlbnYYX193YXNtX3NldF9zdGFja19wb2ludGVyAAMUd2FzaTpjbGkvc3RkaW5AMC4zLjAdW3N0cmVhbS1uZXctMF1yZWFkLXZpYS1zdHJlYW0ABxR3YXNpOmNsaS9zdGRpbkAwLjMuMCdbc3RyZWFtLWRyb3AtcmVhZGFibGUtMF1yZWFkLXZpYS1zdHJlYW0AAxR3YXNpOmNsaS9zdGRpbkAwLjMuMCtbYXN5bmMtbG93ZXJdW2Z1dHVyZS1yZWFkLTFdcmVhZC12aWEtc3RyZWFtAAEUd2FzaTpjbGkvc3RkaW5AMC4zLjAnW2Z1dHVyZS1kcm9wLXJlYWRhYmxlLTFdcmVhZC12aWEtc3RyZWFtAAMVd2FzaTpjbGkvc3Rkb3V0QDAuMy4wLFthc3luYy1sb3dlcl1bZnV0dXJlLXJlYWQtMV13cml0ZS12aWEtc3RyZWFtAAEVd2FzaTpjbGkvc3Rkb3V0QDAuMy4wKFtmdXR1cmUtZHJvcC1yZWFkYWJsZS0xXXdyaXRlLXZpYS1zdHJlYW0AAx13YXNpOmNsaS90ZXJtaW5hbC1pbnB1dEAwLjMuMB1bcmVzb3VyY2UtZHJvcF10ZXJtaW5hbC1pbnB1dAADHndhc2k6Y2xpL3Rlcm1pbmFsLW91dHB1dEAwLjMuMB5bcmVzb3VyY2UtZHJvcF10ZXJtaW5hbC1vdXRwdXQAAxt3YXNpOmZpbGVzeXN0ZW0vdHlwZXNAMC4zLjA/W2FzeW5jLWxvd2VyXVtzdHJlYW0td3JpdGUtMF1bbWV0aG9kXWRlc2NyaXB0b3IucmVhZC12aWEtc3RyZWFtAAAbd2FzaTpmaWxlc3lzdGVtL3R5cGVzQDAuMy4wOFtzdHJlYW0tY2FuY2VsLXJlYWQtMF1bbWV0aG9kXWRlc2NyaXB0b3IucmVhZC12aWEtc3RyZWFtAAQbd2FzaTpmaWxlc3lzdGVtL3R5cGVzQDAuMy4wOVtzdHJlYW0tY2FuY2VsLXdyaXRlLTBdW21ldGhvZF1kZXNjcmlwdG9yLnJlYWQtdmlhLXN0cmVhbQAEG3dhc2k6ZmlsZXN5c3RlbS90eXBlc0AwLjMuMDpbc3RyZWFtLWRyb3AtcmVhZGFibGUtMF1bbWV0aG9kXWRlc2NyaXB0b3IucmVhZC12aWEtc3RyZWFtAAMbd2FzaTpmaWxlc3lzdGVtL3R5cGVzQDAuMy4wOltzdHJlYW0tZHJvcC13cml0YWJsZS0wXVttZXRob2RdZGVzY3JpcHRvci5yZWFkLXZpYS1zdHJlYW0AAwUkcm9vdBBbc3VidGFzay1jYW5jZWxdAAQFJHJvb3QOW3N1YnRhc2stZHJvcF0AAwUkcm9vdBJbd2FpdGFibGUtc2V0LW5ld10ABgUkcm9vdA9bd2FpdGFibGUtam9pbl0AAgUkcm9vdBNbd2FpdGFibGUtc2V0LWRyb3BdAAMFJHJvb3QTW3dhaXRhYmxlLXNldC13YWl0XQABBSRyb290E1t3YWl0YWJsZS1zZXQtcG9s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bGVhcgA+ImpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNmaXQAPwdqcmRfZml0AEAjanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2ZvbnQAQQhqcmRfZm9udABCK2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNmb250LW1ldHJpY3MAQxBqcmRfZm9udF9tZXRyaWNzAEQjanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2ZyZWUARQhqcmRfZnJlZQBGJ2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNnbHlwaC1jcABHDGpyZF9nbHlwaF9jcABIKGpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNoYXMtZ2x5cGgASQ1qcmRfaGFzX2dseXBoAEoianJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2hpdABLB2pyZF9oaXQATCJqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAja2V5AE0HanJkX2tleQBOI2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNsb2FkAE8IanJkX2xvYWQAUCZqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjbWVhc3VyZQBRC2pyZF9tZWFzdXJlAFIoanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI21lbS1wYWdlcwBTKWpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNub2RlLWZsYWdzAFQkanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3BhdGNoAFYJanJkX3BhdGNoAFcmanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3BvaW50ZXIAWAtqcmRfcG9pbnRlcgBZJ2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNwb2ludGVyMgBaJWpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNyZXNpemUAXCNqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjcmljaABeCGpyZF9yaWNoAF8qanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3NjZW5lLWZsYWdzAGAlanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3Njcm9sbABhCmpyZF9zY3JvbGwAYihqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjc2Nyb2xsLWF0AGMNanJkX3Njcm9sbF9hdABkJ2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNzY3JvbGwteABlDGpyZF9zY3JvbGxfeABmJ2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNzY3JvbGwteQBnDGpyZF9zY3JvbGxfeQBoJGpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCN3aGVlbABpI2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCN3cmFwAGsIanJkX3dyYXAAbCRqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNhc3BlY3QAbSFqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNidWYAbiVqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNidWYtbGVuAHAkanJlbmRlcjpydW50aW1lL3J1bnRpbWVAMC4xLjAjY2xpY2tzAHEjanJlbmRlcjpydW50aW1lL3J1bnRpbWVAMC4xLjAjZnJhbWUAciJqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNsb2FkAHQlanJlbmRlcjpydW50aW1lL3J1bnRpbWVAMC4xLjAjcG9pbnRlcgB3JWpyZW5kZXI6cnVudGltZS9ydW50aW1lQDAuMS4wI3JlZHVjZWQAeSRqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNyZXNpemUAfSJqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNzZWVrAH8lanJlbmRlcjpydW50aW1lL3J1bnRpbWVAMC4xLjAjdmlzaWJsZQCAAQhqcl9hbGxvYwD5Aglqcl9hc3BlY3QA+gIJanJfY2xpY2tzAPsCCGpyX2ZyYW1lAPwCB2pyX2luaXQA/QIGanJfbGVuAP4CCmpyX3BvaW50ZXIA/wIGanJfcHRyAIADCmpyX3JlZHVjZWQAgQMJanJfcmVzaXplAIIDB2pyX3NlZWsAgwMKanJfdmlzaWJsZQCEAwlqcmRfYWxsb2MAhQMJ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EMuCgIAACyOEgICAACIAQcCNwYAAaiIDQQE2AgggAygCBEEANgIAIAJBBDYCHCACIABBnI3BgABqIgAoAggiA0EDcTYCGCACIAAoAgQiADYCDCACIANB/P///wdxIgM2AhAgAiAAIANqNgIUIAIgAkEMahD4goCAACACKAIAIQcgAigCBCEIAkAgAigCCCIARQ0AIAEgBpUhBiAAQQJ0IQRDAAAAACEBIAVBCGohCSAIIQADQCABIAYgBUEEaigCACAJKAIAIAAoAgAQ4oGAgACUkiEBAkAjhICAgABBwI3BgABqIgooAggiAyAKKAIARw0AI4SAgIAAQcCNwYAAahDLgoCAAAsgAEEEaiEAI4SAgIAAQcCNwYAAaiIKIANBAWo2AgggCigCBCADQQJ0aiABOAIAIARBfGoiBA0ACwsgByAIQQRBBBCygICAACOEgICAAEHAjcGAAGooAgghAwsgAkEgahCDgICAACADC4gBAQN/I4SAgIAAIQICQCABDQAgAEEANgIIIABCgICAgBA3AgAPC0EAIQMCQCABQQBIDQAgAkHAjcGAAGooAgQhBEEBIQNBASABELaAgIAAIgJFDQAgACACNgIEIAAgATYCAAJAIAFFDQAgAiAEIAH8CgAACyAAIAE2AggPCyADIAEQqoCAgAAAC6ABAQF/EIKAgIAAQRBrIQQCQAJAIAANAEEAIQAgBEEMaiEDDAELIAQgAjYCDCAAIANsIQAgBEEIaiEDCyADIAA2AgACQCAEKAIMIgBFDQAgBCgCCCIERQ0AIAEjhICAgABBiMbBgABqQSBBICAEIAAgBCAASxsiBEEIIARBCEsbQX9qIgRnayAEQQBIG0ECdGoiBCgCADYCACAEIAE2AgALC4ECAQJ/EIKAgIAAQSBrIgIQg4CAgAACQCOEgICAAEHgx8GAAGotAAANACOEgICAACEDEKSAgIAAIANB4MfBgABqQQE6AAALIAAgARC0gICAACEDIAAgARC1gICAACEBAkACQAJAAkAgA0UNACABDQELIAJBADYCHCACQoCAgIAQNwIUDAELQQEgAxC2gICAACIARQ0BIAIgADYCGCACIAM2AhQCQCADRQ0AIAAgASAD/AoAAAsgAiADNgIcCyOEgICAACEDIAJBCGogAkEUahCogICAACADQezFwYAAaiIDIAIpAwg3AgAgAkEgahCDgICAACADDwtBASADEKqAgIAAAAuiAQEBf0HgBCECAkAgAUEGRg0AQQAhAiAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AAkACQAJAAkACQAJAIAEOBgABAgMEBQYLIAAoAixBBHQPCyAAKAJQQQJ0DwtBIA8LIAAoAlxBAnQPCyAAKAJEQQN0DwsgACgCaEECdCECCyACC6cBAQF/I4SAgIAAIQICQCABQQZHDQAgAkGC1MCAAGoPC0EAIQICQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AAkACQAJAAkACQAJAIAEOBgABAgMEBQYLIAAoAigPCyAAKAJMDwsgAEGQAWoPCyAAKAJYDwsgACgCQA8LIAAoAmQhAgsgAgviAQECfwJAAkAjhICAgABBiMbBgABqQQBBAUEgIAEgACABIABLGyIBQQggAUEISxtBf2oiAWdrdCABQQBIGyICaEECdGoiAygCACIBDQACQCOEgICAAEGExsGAAGooAgAiAQ0APwAhASOEgICAAEGExsGAAGogAUEQdCIBNgIACyAAQQggAEEISxsiACABakF/akEAIABrcSIBIAJqIgA/AEEQdCIDTQ0BIAAgA2tB//8DakEQdkAAQX9HDQFBAA8LIAMgASgCADYCACABDwsjhICAgABBhMbBgABqIAA2AgAgAQs/AQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAhCkgICAACACQeDHwYAAakEBOgAACyAAIAEQtICAgAALiQEBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEBEKSAgIAAIAFB4MfBgABqQQE6AAALAkAgAEF/aiIAI4SAgIAAQZCNwYAAaigCCE8NACOEgICAAEGQjcGAAGooAgQgAEH0AWxqIgAoAgBBAkYNACAAQQA2AkQgACAAKAKwAUEgcTYCsAELCz0BAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEBEKSAgIAAIAFB4MfBgABqQQE6AAALIAAQuoCAgAALWAEBf0EAIQECQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAAQzIKAgAAgACgCsAEhAQsgAQtBAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAxCkgICAACADQeDHwYAAakEBOgAACyAAIAEgAhC8gICAAAvoAgEGfxCCgICAAEHwA2siAxCDgICAACADQQhqEL2CgIAAIANBCGogACABIAIQ3YCAgAAaI4SAgIAAIQQgA0EIahDMgoCAACAEQZCNwYAAaiIEKAIEIQUCQAJAAkAgBCgCCCIGRQ0AIAZB9AFsIQdBACEIIAUhBANAIAQoAgBBAkYNAiAIQQFqIQggBEH0AWohBCAHQYx+aiIHDQALCyADQfwBaiADQQhqQfQB/AoAAAJAIAYjhICAgABBkI3BgABqKAIARw0AI4SAgIAAIQQQ8YKAgAAgBEGQjcGAAGooAgQhBQsgBSAGQfQBbGogA0H8AWpB9AH8CgAAI4SAgIAAQZCNwYAAaiAGQQFqIgQ2AggMAQsgA0H8AWogA0EIakH0AfwKAAACQCAFIAhB9AFsaiIEKAIAQQJGDQAgBBDFgoCAAAsgBCADQfwBakH0AfwKAAAgCEEBaiEECyADQfADahCDgICAACAEC7EBAQJ/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAhCkgICAACACQeDHwYAAakEBOgAACwJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiICKAIAQQJGDQAgAbwiAEH/////B3EiA0UgAEF/akH///8DSXIgA0GAgIB8akGAgID4B0kgAEF/SnFyQQFHDQAgAiABOALsAQsLiQEBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEBEKSAgIAAIAFB4MfBgABqQQE6AAALAkAgAEF/aiIAI4SAgIAAQZCNwYAAaigCCE8NACOEgICAAEGQjcGAAGooAgQgAEH0AWxqIgAoAgBBAkYNACAAQQA2AmggACAAKAKwAUFfcTYCsAELC2YBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEGEKSAgIAAIAZB4MfBgABqQQE6AAALIAQgBRCvgICAACAAIAEgAiADQf8BcUEARxDAgICAACEDIAUgBEEBQQEQsoCAgAAgAwuQAwQEfwF9AX8BfRCCgICAAEEgayIEEIOAgIAAQQAhBQJAIAAjhICAgABBzI3BgABqIgYoAghPDQAgBigCBCAAQSRsaiIHKAIAQX9GDQACQAJAIAMNAEMAAAAAIQgMAQsgBEEMaiAHQQRqIgYoAgAgB0EIaiIDKAIAENWCgIAAIAQoAhAhCQJAAkAgBCgCFCIADQBDAAAAACEIDAELIABBAnQhBUMAAAAAIQggCSEAA0AgCCAGKAIAIAMoAgAgACgCABDigYCAAJIhCCAAQQRqIQAgBUF8aiIFDQALCyAHKgIMIQogBCgCDCAJQQRBBBCygICAACABIAiUIAqVIQgLIARBBDYCHCAEI4SAgIAAQZyNwYAAaiIAKAIEIgU2AgwgBCAAKAIIIgBBA3E2AhggBCAAQfz///8HcSIANgIQIAQgBSAAajYCFCAEIARBDGoQ+IKAgAAgByAEKAIEIgAgBCgCCCABIAIgCBDXgoCAACEFIAQoAgAgAEEEQQQQsoCAgAALIARBIGoQg4CAgAAgBQtXAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAhCkgICAACACQeDHwYAAakEBOgAACyAAIAEQr4CAgAAQwoCAgAAhAiABIABBAUEBELKAgIAAIAIL2xEJBH8EfQJ+CX8BfQJ/An4BfwJ9EIKAgIAAQYABayIAEIOAgIAAAkACQCOEgICAAEGcjcGAAGoiASgCCCICQQ5JDQAgASgCBCIDKAAAQcqkmQJHDQAgAy0ABEEBRw0AIAAgAjYCCCAAIAM2AgQgAkEORg0AIAMvAAwiAUEBIAFBAUsbsyEEIAMuAAqyIQUgAy4ACLIhBiADLwAGsyEHQgAhCEEPIQFCACEJAkADQCADIAFqQX9qLAAAIgpB/wBxrSAJhiAIhCEIIApBf0oNASAJQjhWDQIgCUIHfCEJIAIgAUYhCiABQQFqIQEgCg0CDAALCyAAIAE2AgwgCKciC0HAmgxLDQAgAEEQaiALEPKCgIAAAkACQAJAIAsNACAAKAIYIQEgACgCFCEDDAELIABB5ABqIQxBACENQQAhDgNAIAAoAgwiAiAAKAIIIg9PDQIgAiAPIAIgD0sbIRAgDkEBaiEOIAJBA2ohCiACQQFqIQEgAkECaiICIAAoAgQiEWohA0IAIQhCACEJAkADQCARIAFqQX9qLAAAIhJB/wBxrSAJhiAIhCEIIBJBf0oNASAJQjhWDQQgA0EBaiEDIApBAWohCiACQQFqIQIgCUIHfCEJIBAgAUYhEiABQQFqIQEgEkUNAAwECwsgDSAIp2oiECANSQ0CIAEgD08NAiAPIAEgDyABSxshEkIAIQhCACEJAkADQCARIAJqQX9qLAAAIgFB/wBxrSAJhiAIhCEIIAFBf0oNASAJQjhWDQQgA0EBaiEDIApBAWohCiAJQgd8IQkgEiACRiEBIAJBAWohAiABDQQMAAsLIAIgD08NAiAItSAElSETIA8gAiAPIAJLGyECQgAhCEIAIQkCQANAIAMsAAAiAUH/AHGtIAmGIAiEIQggAUF/Sg0BIAlCOFYNBCADQQFqIQMgCUIHfCEJIAIgCkYhASAKQQFqIQogAQ0EDAALCyAAIAo2AgwgAEEoaiAIpyIUQcAAIBRBwABJGxD2goCAAAJAAkAgFEUNAEEAIRVCACEWQgAhFwJAA0AgACgCDCIBIAAoAggiGE8NAyABIBggASAYSxshCiAVQQFqIRUgACgCBCEDIAFBAWohAUIAIQhCACEJAkADQCADIAFqQX9qLAAAIgJB/wBxrSAJhiAIhCEIIAJBf0oNASAJQjhWDQUgCUIHfCEJIAogAUYhAiABQQFqIQEgAkUNAAwFCwsgCKciDUGgjQZLDQMgAEEcaiANEOaBgIAAAkACQCANRQ0AQQAhEkEAIQ8DQAJAIBJBA3EiAg0AIAEgGE8NBSADIAFqLQAAIQ8gAUEBaiEBCyAPQf8BcSACQQF0dkEDcSIRQQNGDQQCQCAAKAIkIgogACgCHEcNACAAQRxqEIeBgIAACyAAKAIgIgIgCmogEToAACAAIApBAWoiCjYCJCANIBJBAWoiEkcNAAwCCwsgACgCICECIAAoAiQhCgsgACABNgIMAkACQAJAIApFDQBBACEBA0AgASACLQAAakEBaiEBIAJBAWohAiAKQX9qIgoNAAsgAEE0aiABQQFqIgIQ54GAgAAgAg0BIAAoAjwhAQwCC0EBIQIgAEE0akEBEOeBgIAACwJAA0AgAEHYAGogAEEEahD3goCAAAJAIAAoAlgNACAAKAI0IQMMAgsgACkDYCEJIABB2ABqIABBBGoQ94KAgAAgACgCNCEDIAApA1hCAVINASAAKQNgIBZ8Iha0IASVIRkgCSAXfCIXtCAElSEaAkAgACgCPCIBIANHDQAgAEE0ahDOgYCAAAsgACgCOCABQQN0aiIDIBk4AgQgAyAaOAIAIAAgAUEBaiIBNgI8IAJBf2oiAkUNAgwACwsgAyAAKAI4QQRBCBCygICAAAwCCwJAIAFFDQAgACAAKQIcNwNYIAAgACgCJDYCYCAAKAI4IgIpAgAhCSAMIAJBCGogAUF/ahDpgYCAAAJAIAAoAjAiAyAAKAIoRw0AIABBKGoQ6oGAgAALIAAoAiwgA0EkbGoiASAAKQNYNwIAIAEgACkDYDcCCCABIAApA2g3AhAgAUEBOgAgIAEgCTcCGCAAIANBAWo2AjAgACgCNCACQQRBCBCygICAACAVIBRHDQEMAwsLQQBBACOEgICAAEHwssGAAGoQo4GAgAAACyAAKAIcIAAoAiBBAUEBELKAgIAADAELAkAgACgCGCICIAAoAhBHDQAgAEEQahDygYCAAAsgACgCFCIDIAJBFGxqIgEgACkCKDcCACABIAAoAjA2AgggASATOAIQIAEgEDYCDCAAIAJBAWoiATYCGCAQIQ0gDiALRg0CDAELCyAAQShqEPiBgIAADAELAkAgAUUNACADIAFBFGxqIgJBbGpFDQAgAkF4aigCAEF/Rg0BCxDzgoCAACECIABBNGpDAACAPyAHIAcgB1wbIgdDAACAPyAHQwAAgD9eGyIHQwrXoz2UIhm8rSIJIAdDuB4FP5QiGrytIgggCCAHQzMzMz+UIhO8rUIghiIWhCAWIAmEEPSCgIAAIABB2ABqIAdDj8J1PZQiBLytQiCGIgkgGSAEkrytIgiEIBMgBJO8rUIghiIWIAiEIBYgGiAEk7ytIgiEIAkgCIQQ9IKAgAAgAiAAQTRqQST8CgAAIAJBJGogAEHYAGpBJPwKAAAgB0OamRk/lCEEAkAgASAAKAIQRw0AIABBEGoQ8oGAgAAgACgCFCEDCyADIAFBFGxqIgMgBDgCECADQoKAgIBwNwIIIAMgAjYCBCADQQI2AgAgACABQQFqNgIYQX8hASAAKAIQIgNBf0YNAiAAKQIUIQkCQCOEgICAAEHMjcGAAGoiAigCCCIBIAIoAgBHDQAQ8IKAgAALI4SAgIAAQcyNwYAAaiIKKAIEIAFBJGxqIgJBADYCICACQQA2AhggAiAFOAIUIAIgBjgCECACIAc4AgwgAiAJNwIEIAIgAzYCACAKIAFBAWo2AggMAgsgAEEQahD1goCAAAtBfyEBCyAAQYABahCDgICAACABCz8BAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACECEKSAgIAAIAJB4MfBgABqQQE6AAALIAAgARDEgICAAAtvAgF9AX9DAAAAACECAkAgACOEgICAAEHMjcGAAGoiAygCCE8NACADKAIEIABBJGxqIgAoAgBBf0YNAAJAAkACQAJAIAEOAwECAwALIAAoAghBf2qzDwsgACoCDA8LIAAqAhAPCyAAKgIUIQILIAILPQEBfwJAI4SAgIAAQeDHwYAAai0AAA0AI4SAgIAAIQEQpICAgAAgAUHgx8GAAGpBAToAAAsgABDGgICAAAtLAQF/AkAgAEF/aiIAI4SAgIAAQZCNwYAAaiIBKAIITw0AAkAgASgCBCAAQfQBbGoiACgCAEECRg0AIAAQxYKAgAALIABBAjYCAAsLPwEBfwJAI4SAgIAAQeDHwYAAai0AAA0AI4SAgIAAIQIQpICAgAAgAkHgx8GAAGpBAToAAAsgACABEMiAgIAAC38BAn9BfyECAkACQCAAI4SAgIAAQcyNwYAAaiIDKAIITw0AQX8hAiADKAIEIABBJGxqIgAoAgBBf0YNACABQQFqIAAoAggiA08NACABIANPDQEgACgCBCABQRRsaigCDCECCyACDwsgASADI4SAgIAAQeC/wYAAahCjgYCAAAALPwEBfwJAI4SAgIAAQeDHwYAAai0AAA0AI4SAgIAAIQIQpICAgAAgAkHgx8GAAGpBAToAAAsgACABEMqAgIAAC5IBAQN/EIKAgIAAQRBrIgIQg4CAgABBACEDAkAgACOEgICAAEHMjcGAAGoiBCgCCE8NACABQSBJDQAgBCgCBCAAQSRsaiIAKAIAQX9GDQAgAUF/Rg0AIAFB/wBGDQAgAkEIaiAAQQRqKAIAIABBCGooAgAgARDjgYCAACACKAIIQQBHIQMLIAJBEGoQg4CAgAAgAwtBAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAxCkgICAACADQeDHwYAAakEBOgAACyAAIAEgAhDMgICAAAuLAQECfxCCgICAAEEgayIDEIOAgIAAQX8hBAJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiIAKAIAQQJGDQAgAyACOAIcIAMgATgCGCADQQxqIAAgA0EYahC7goCAACADKAIMIQQLIANBIGoQg4CAgAAgBAtIAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAxCkgICAACADQeDHwYAAakEBOgAACyAAIAFB/wFxQQBHIAIQzoCAgAALigECAX8BfkEAIQMCQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIABBCEEJIAEbIAAoAsABIAAoAsgBIgMgA0F/RhsgACkCzAEiBKcgBEIgiKdBAEEAIAIQvIKAgAAgACgCsAEhAwsgAwtZAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAxCkgICAACADQeDHwYAAakEBOgAACyABIAIQr4CAgAAgABDQgICAACEAIAIgAUEBQQEQsoCAgAAgAAvhBAMEfwR9AX4QgoCAgABBoAJrIgEQg4CAgABBfSECAkAgAEF/aiIAI4SAgIAAQZCNwYAAaigCCE8NACOEgICAAEGQjcGAAGooAgQgAEH0AWxqIgAoAgBBAkYNACABQSxqI4SAgIAAQZyNwYAAaiICKAIEIAIoAghByqSR4gQQvoKAgABBfyECIAEoAiwiA0F/Rg0AIAEoAjAhBCABKAI0IQIgAUECNgIMIAEgAjYCCCABIAQ2AgQgAUEsaiABQQRqQQAQv4KAgAACQCABKAIsQX9GDQAgASABKAI0NgIYIAEgASkCLDcDECAAKgLsASEFIAAqArQBIQYgACoCuAEhByAAKgK8ASEIIAAoAmghAiAAQQA2AmggACkCYCEJIABCgICAgMAANwJgIAEgAjYCKCABIAk3AyAgAUEsahC9goCAACAAEMWCgIAAIAAgAUEsakH0AfwKAAAgACAIOAK8ASAAIAc4ArgBIAAgBjgCtAEgACgCYCAAKAJkQQRBBBCygICAACAAIAU4AuwBIABBADYCrAEgACAHOAKoASAAIAY4AqQBIAAgCDgCoAEgAEKAgID8i4CAwD83ApgBIABDAAAAwCAHlTgClAEgAEMAAABAIAaVOAKQASAAIAEoAig2AmggACABKQMgNwJgIAAgACgCsAFBBHI2ArABIAFBADYCLCAAQQBBACABQRBqIAFBLGoQxoKAgAAgABDKgoCAACAAEMyCgIAAIAEoAiwhAiADIARBBEEEELKAgIAADAELIAMgBEEEQQQQsoCAgABBfiECCyABQaACahCDgICAACACC1sBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEEEKSAgIAAIARB4MfBgABqQQE6AAALIAIgAxCvgICAACAAIAEQ0oCAgAAhASADIAJBAUEBELKAgIAAIAELvgIEAX8BfQR/AX0QgoCAgABBIGsiAhCDgICAAEMAAIC/IQMCQCAAI4SAgIAAQcyNwYAAaiIEKAIITw0AIAQoAgQgAEEkbGoiBSgCAEF/Rg0AIAJBBDYCHCACI4SAgIAAQZyNwYAAaiIAKAIEIgQ2AgwgAiAAKAIIIgBBA3E2AhggAiAAQfz///8HcSIANgIQIAIgBCAAajYCFCACIAJBDGoQ+IKAgAAgAigCBCEGAkACQCACKAIIIgANAEMAAAAAIQMMAQsgAEECdCEEQwAAAAAhAyAFQQhqIQcgBiEAA0AgAyAFQQRqKAIAIAcoAgAgACgCABDigYCAAJIhAyAAQQRqIQAgBEF8aiIEDQALCyAFKgIMIQggAigCACAGQQRBBBCygICAACABIAOUIAiVIQMLIAJBIGoQg4CAgAAgAws3AQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhABCkgICAACAAQeDHwYAAakEBOgAACz8AC4UBAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAhCkgICAACACQeDHwYAAakEBOgAAC0EAIQICQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAAgARDVgICAACECCyACC1ABAX9BACECAkAgACgCeCAAKAJ8IAEQx4GAgAAiAUUNACABKAIAIgEgACgCFE8NACAAKAIQIAFB/ABsaiIAKAIAQQJGDQAgACgCQCECCyACC1kBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEDEKSAgIAAIANB4MfBgABqQQE6AAALIAEgAhCvgICAACAAENeAgIAAIQAgAiABQQFBARCygICAACAAC5QqBQ1/An0EfwF+BH8QgoCAgABB8ABrIgEQg4CAgABBfSECAkAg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QegAakEo/AoAACAAQcAAaiAAQRhqENOCgIAAIAAoAkQhBQJAIAAoAkgiAUUNACAFIAFBGGxqIQMgAEH4AGohBiAFIQIDQCACKQIAIQcgACACQQhqKQIANwJwIAAgBzcCaCOEgICAAEHAjcGAAGogAEHoAGogBhCagoCAACACQRhqIgIgA0cNAAsLIAAoAlAhCAJAIAAoAlQiCUUNACAJQQV0IQogAEGQAWohC0EAIQMgACgCICEMIAAoAhwhDQNAIAggA2oiAkEMaigCACIGIAFPDQMgAEHYAGogDSAMIAUgBkEYbGpBBGoqAgAgAhDTgYCAACACQQRqKQIAIQcgAkEYaigCACEOIAIoAgAhDyAAIAJBHGotAAA2AowBIAAgDjYCiAEgACAHNwJsIAAgACkCYDcCgAEgACAAKQJYNwJ4IAAgBjYCdCAAIA82AmgjhICAgABBwI3BgABqIABB6ABqIAsQmoKAgAAgCiADQSBqIgNHDQALCyOEgICAAEH8xcGAAGogCTYCACAAKAJMIAhBBEEgELKAgIAAIAAoAkAgBUEEQRgQsoCAgAAgACgCHCECAkAgACgCICIDRQ0AA0AgAigCACACQQRqKAIAQQRBBBCygICAACACQSxqIQIgA0F/aiIDDQALIAAoAhwhAgsgACgCGCACQQRBLBCygICAAAsgACgCDCAEQQRBBBCygICAACAAQZABahCDgICAACABDwsgBiABI4SAgIAAQfC/wYAAahCjgYCAAAALjwEBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEBEKSAgIAAIAFB4MfBgABqQQE6AAALQQAhAQJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiIAKAIAQQJGDQAgACgCsAEgAC0A8QFBB3RBgAFxciEBCyABC0MBAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACEEEKSAgIAAIARB4MfBgABqQQE6AAALIAAgASACIAMQ4oCAgAALYQEBf0EAIQQCQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAAgASACIANBABDngoCAABogACgCsAEhBAsgBAtBAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhAxCkgICAACADQeDHwYAAakEBOgAACyAAIAEgAhDkgICAAAufAQECfxCCgICAAEEQayIDEIOAgIAAQX8hBAJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiIAKAIAQQJGDQAgA0EIaiAAQRxqKAIAIABBIGooAgAgASACQwAAAABDAAAAABDrgoCAACADKAIMQX8gAygCCEEBcRshBAsgA0EQahCDgICAACAECz8BAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACECEKSAgIAAIAJB4MfBgABqQQE6AAALIAAgARDmgICAAAt/AgF/AX0QgoCAgABBEGsiAhCDgICAAEMAAAAAIQMCQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAJBCGogACABEOyCgIAAIAIqAgghAwsgAkEQahCDgICAACADCz8BAX8CQCOEgICAAEHgx8GAAGotAAANACOEgICAACECEKSAgIAAIAJB4MfBgABqQQE6AAALIAAgARDogICAAAt/AgF/AX0QgoCAgABBEGsiAhCDgICAAEMAAAAAIQMCQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAJBCGogACABEOyCgIAAIAIqAgwhAwsgAkEQahCDgICAACADC4sBAQF/AkAjhICAgABB4MfBgABqLQAADQAjhICAgAAhBRCkgICAACAFQeDHwYAAakEBOgAAC0EAIQUCQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAAgASACIAMgBBDqgICAACEFCyAFC5YCAQN/EIKAgIAAQTBrIgUQg4CAgAACQCABvEEBdEH///93Sw0AIAK8QQF0QYCAgHhPDQAgA7wiBkEBdEGAgIB4Tw0AIAS8IgdBAXRBgICAeE8NACAAIAI4AtABIAAgATgCzAEgBSACOAIsIAUgATgCKCAFQQhqIAAoAhwgACgCICABIAIgAyAEEOuCgIAAAkAgBSgCCEEBcUUNACAFQRRqIAAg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DyAIQRxsIRAgACgCeEEIaiEJIAJBOGohEQNAIAlBfGooAgAhCAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkAgCSgCACISQX9qDgIBAAILAkACQCAILwAAQfPCAUYNACAILwAAQfPEAUYNACAILwAAQfPGAUYNACAILwAAQfLCAUYNACAILwAAQfLEAUYNACAILwAAQfngAEYNAEMAAIA/IQ0gCC8AAEH54gBHDQELQwAAAAAhDQsgByAIQQJBAiAKIA0gCxCbgoCAACENAkAgCC8AAEH54ABGDQAgCC8AAEH54gBHDQMLIAcgCEECQQEgCkMAAIA/IAsQm4KAgAAhDiAILwAAIQgjhICAgAAhEiACQQhqIAAoAoQBIAAoAogBIBJB2M7AgABB0M7AgAAgCEH54ABGG2pBCBDUgYCAACACKAIIIRIgAigCDCEIIAJCgICAgICAgMA/NwJEIAJCADcCPCACIA44AjggAkEANgI0IAJCADcCLCACIA44AiggCA4CAwUECyAHIAhBAUECIApDAAAAAEMAAIA/IAgtAABB5wBGGyALEJuCgIAAIQ0CQCAILQAAIhJB5wBGDQAgEkH0AEcNAiOEgICAACESIAcgCEEBQQEgCkMAAIA/IAsQm4KAgAAhDiACQRBqIAAoAoQBIAAoAogBIBJB587AgABqQQcQ1IGAgAAgAigCECESIAIoAhQhCCACQoCAgICAgIDAPzcCRCACQgA3AjwgAiAOOAI4IAJBADYCNCACQgA3AiwgAiAOOAIoIAgOAgkLCgsjhICAgAAhEiAHIAhBAUEDIApDAAAAACALEJuCgIAAIQ4gAkEYaiAAKAKEASAAKAKIASASQeDOwIAAakEHENSBgIAAIAIoAhghEiACKAIcIQggAkKAgICAgICAwD83AkQgAkIANwI8IAIgDkM1+o48lCIOEKOEgIAAIhM4AjggAiAOELKEgIAAIg44AjQgAkEANgIwIAIgDow4AiwgAiATOAIoIAgOAgUHBgsgByAIIBJBAiAKQwAAgD8gCxCbgoCAACENCyACQaACaiOEgICAAEGszsCAAGpBJPwKAAAMCQtBAEEAI4SAgIAAQciiwYAAahCjgYCAAAALIAJBoAJqIAJBKGogEioCACASKgIEEJyCgIAADAcLQQFBASOEgICAAEHYosGAAGoQo4GAgAAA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BEEMELKAgIAAIAAoAhAhAQJAIAAoAhQiAkUNACABIQMDQAJAIAMoAgAiBEF/Rg0AIAQgA0EEaigCAEEEQRQQsoCAgAALIANBOGohAyACQX9qIgINAAsLIAAoAgwgAUEEQTgQsoCAgAAgACgCHCEEAkAgACgCICICRQ0AIAQhAwNAIAMoAgAgA0EEaigCAEEEQQQQsoCAgAAgA0HQAGohAyACQX9qIgINAAsLIAAoAhggBEEEQdAAELKAgIAAIABBPGoQ9IGAgAAgACgCKCEEAkAgACgCLCICRQ0AIAQhAwNAIAMoAgAgA0EEaigCAEEBQQEQsoCAgAAgA0EMaigCACADQRBqKAIAQQRBEBCygICAACADQRxqIQMgAkF/aiICDQALCyAAKAIkIARBBEEcELKAgIAAIABB/ABqEPGBgIAAIAAoAjQhBQJAIAAoAjgiAkUNACAFIQMDQCADKAIAIANBBGooAgBBAUEBELKAgIAAIANBFGooAgAhBCADQRBqKAIAIQECQAJAIANBDGooAgANACABIARBBEEEELKAgIAADAELIAEgBEEBQQEQsoCAgAALIANBHGohAyACQX9qIgINAAsLIAAoAjAgBUEEQRwQsoCAgAALzQEBA38QgoCAgABBEGsiAhCDgICAAAJAAkACQCABDQBBACEBIAJBADYCDCACQoCAgIDAADcCBAwBC0EEIAFBHGwiAxC2gICAACIERQ0BIAJBADYCDCACIAQ2AgggAiABNgIEIAEhAwNAIARCgICAgMAANwIAIARBCGpCADcCACAEQRBqQgA3AgAgBEEYakEANgIAIARBHGohBCADQX9qIgMNAAsLIAAgAikCBDcCACAAIAE2AgggAkEQahCDgICAAA8LQQQgAxCqgICAAAALTwEBfxCCgICAAEEQayIBEIOAgIAAIAFBCGogACAAKAIAENGDgIAAAkAgASgCCCIAQX9GDQAgACABKAIMEKqAgIAAAAsgAUEQahCDgICAAAtVAQF/EIKAgIAAQRBrIgEQg4CAgAAgAUEIaiAAIAAoAgBBAUEBQQEQyoGAgAACQCABKAIIIgBBf0YNACAAIAEoAgwQqoCAgAAACyABQRBqEIOAgIAAC68EAgJ/AX4CQAJAAkACQAJAAkACQAJAAkACQCACDgIAAQILIABBADoAAUEBIQEMCAsgAS0AACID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aiEaIAQoAogBIgkgCEEUbGohKyAEKAKAASEqIAQoAnwhLCAbIQEDQAJAIBEgASgCACIDKgIYkiILIDldDQAgESADKgIQkiIMIDheDQAgQSADKgIckiINIDZdDQAgQSADKgIUkiIPIDdeDQAgAygCDCEtAkAgCEUNACAEIA04AuwBIAQgDDgC6AEgBCANOALkASAEIAs4AuABIAQgDzgC3AEgBCALOALYASAEIA84AtQBIAQgDDgC0AEgCSEoA0AgKCIAQRRqISggACoCDCAAKgIEIguTIQwgACoCCCAAKgIAIg2TIQ8gACoCECEUQQAhAANAIABBIEYNAyAEQdABaiAAaiECIABBCGohACAKIA8gAkEEaioCACALk5QgDCACKgIAIA2TlJOUIBRdDQALICggK0cNAAsLIARBADYCUCADKAIEIQACQAJAAkAgAygCCCIDIAQoAkhNDQAgBEHIAGpBACADQQRBCBDJgYCAACAEKAJMISggBCgCUCECDAELQQAhAiAEKAJMISggA0UNAQsgAiADaiFIICggAkEDdGohAgNAIAIgFiAAKgIAIBGSIgsgEJQgAEEEaioCACBBkiIMIBKUkpK8rUIghiATIAsgFZQgDCAOlJKSvK2ENwIAIABBCGohACACQQhqIQIgA0F/aiIDDQALIEghAgsgBCACNgJQIARByABqIQMCQCAoIAIgBUEEIEcQlIKAgAANACAoIAIgBUEEIEcgBEHUAGogBEHsAGoQlYKAgAAgBEHUAGohAyAEKAJcIQILIAJBA0kNACADKAIEIUgCQCAqRQ0AIAJBA3QhSUEAIQADQAJAAkBBACAAQQFqIiggKiAoRiJKGyICICpPDQAgLCACQQN0aiICKgIAICwgAEEDdGoiACoCACINkyIPIAIqAgQgACoCBCIUkyJGEKmEgIAAQwrXI7yUIUsgSSECIEghAANAIAJFDQUgACoCACELIAAqAgQhDCACQXhqIQIgAEEIaiEAIDQgDyAMIBSTlCBGIAsgDZOUk5QgS11FDQIMAAsLIAIgKiOEgICAAEHQu8GAAGoQo4GAgAAACyAoIQAgSkUNAAsgAygCCCECIAMoAgQhSAsCQCBIIAIgLCAqIDQQlIKAgAANACADKAIEIAMoAgggLCAqIDQgBEHgAGogBEHsAGoQlYKAgAAgBEHgAGohAwsgAygCCCIAQQNJDQAgMSADKAIEIAAgLRCSgoCAAAsgAUEEaiIBIBpHDQALQQQgBUEEQQgQsoCAgAAgKSEAIEUgKSA/SnINAgwACwtBBEEgEKqAgIAAAAsCQCBAQQFqIgAgQEgNACAAID1MDQELCyAEKAKIASEJIAQoAoQBIQILIAIgCUEEQRQQsoCAgAAgOyA6QQRBFBCygICAACA1IDNBBEEIELKAgIAACyAuQSRqIi4gL0YNCgwACwsgACA6EKqAgIAAAAtBBCACEKqAgIAAAAsgCSACI4SAgIAAQdCxwYAAahCjgYCAAAALQQRBEBCqgICAAAALIBkgAiOEgICAAEGQssGAAGoQo4GAgAAACyADIAIjhICAgABB8LHBgABqEKOBgIAAAAsgAiAFI4SAgIAAQeCxwYAAahCjgYCAAAALIAItAA0hGSACKAIQIQMgACgCBCAAKAIIIAEoAhAgASgCFCACKAIUIARBIGoQkYKAgAAhBQJAIAMgASgCCCICTw0AQQAhCAJAAkACQCABKAIEIANBDGxqIgIoAggiGg0AQQQhKEEAISpBACEJDAELIAIoAgQhAUEEIBpBDGwiAhC2gICAACIoRQ0BICghAiAaIQMDQCAEQdABaiABIARBIGogACoCEBDMgYCAACACIAQoAtgBNgIIIAIgBCkC0AE3AgAgAkEMaiECIAFBJGohASADQX9qIgMNAAsgGiEqIBohCQsgCUEDdCECAkAgCUH/////AUsNACACQfz///8HSw0AIAAoAgAhAUEAIQACQAJAIAINAEEEISlBACErDAELQQQhCCAJIStBBCACELaAgIAAIilFDQELAkAgCUUNACAoQQhqIQAgKSECIBohAwNAIAIgAEF8aikCADcCACACQQhqIQIgAEEMaiEAIANBf2oiAw0ACyAJIQALIARBADYCuAEgBEKAgICAwAA3ArABICkgACAZQQFxIARBsAFqEJaCgIAAIAQoArQBIRsCQCAEKAK4ASIAIABBA3BrIhlBA0kNACAEQeABaiEIIBshAgNAIAEoAgghA0EAIQADQCACIABqKQIAIRggBCAFNgLcASAEIAM2AtgBIAQgGDcC0AEgASAEQdABaiAIEIiCgIAAIABBCGoiAEEYRw0ACyACQRhqIQIgGUF9aiIZQQNPDQALCyAEKAKwASAbQQRBCBCygICAACAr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EIOAgIAAIAFBBGogABDYgYCAACOEgICAAEGcjcGAAGoiACgCACAAKAIEQQFBARCygICAACAAIAEpAgQ3AgAgACABKAIMNgIIIAAoAgQhACABQRBqEIOAgIAAIAALVgACQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIABBADYCRCAAIAAoArABQSBxNgKwAQsLgAEBAn8CQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiAigCAEECRg0AIAG8IgBB/////wdxIgNFIABBf2pB////A0lyIANBgICAfGpBgICA+AdJIABBf0pxckEBRw0AIAIgATgC7AELC1YAAkAgAEF/aiIAI4SAgIAAQZCNwYAAaigCCE8NACOEgICAAEGQjcGAAGooAgQgAEH0AWxqIgAoAgBBAkYNACAAQQA2AmggACAAKAKwAUFfcTYCsAELC14BAX9BACEBAkAgAEF/aiIAI4SAgIAAQZCNwYAAaigCCE8NACOEgICAAEGQjcGAAGooAgQgAEH0AWxqIgAoAgBBAkYNACAAKAKwASAALQDxAUEHdEGAAXFyIQELIAELBAA/AAtUAQF/QQAhAgJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiIAKAIAQQJGDQAgACABENWAgIAAIQILIAILXgEBf0EAIQcCQCAAQX9qIgAjhICAgABBkI3BgABqKAIITw0AI4SAgIAAQZCNwYAAaigCBCAAQfQBbGoiACgCAEECRg0AIAAgASACIAMgBCAFIAYQ24CAgAAhBwsgBwtYAQF/QQAhBAJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiIAKAIAQQJGDQAgACABIAIgAxDdgICAACEECyAECxIAI4SAgIAAQfzFwYAAaigCAAtaAQF/QQAhBQJAIABBf2oiACOEgICAAEGQjcGAAGooAghPDQAjhICAgABBkI3BgABqKAIEIABB9AFsaiIAKAIAQQJGDQAgACABIAIgAyAEEOqAgIAAIQULIAULEgAjhICAgABBwI3BgABqKAIEC1oBAX1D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A0AgAigCACACQQRqKAIAQQRBCBCygICAACACQQxqIQIgCUF/aiIJDQALCyABKAIUIAdBBEEMELKAgIAAIAEoAgggASgCDEEEQQQQsoCAgAAgAUHAAGoQg4CAgAAgBQ8LIAMgAhCqgICAAAALEwEBfxCCgICAACEAEKCDgIAAAAsTAQF/EIKAgIAAIQAQq4OAgAAAC7IXAgR/BH4QgoCAgABBgAVrIgUQg4CAgAAjhICAgABBvMfBgABqIgYgBigCACIGQQFqNgIAIAUgATYCHCAFIAA2AhggBSACNgIgAkACQAJAIAZBAEgNABCBgICAAEGIgICAAGoiBi0ABA0BIAZBAToABCAGIAYoAgBBAWo2AgACQAJAI4SAgIAAQdDHwYAAaigCACIBQf3///8DSw0AI4SAgIAAQdDHwYAAaiIAIAFBAWogACgCACIAIAAgAUYiARs2AgAgAQ0BC0GcfyECAkADQCACIQAjhICAgABB0MfBgABqKAIAIgFB/////wNHDQEgAEEBaiECIAANAAsLQQAhAgNAAkACQAJAIAJBAXENAANAAkACQCABQf////8DcSIAQf3///8DSw0AIAFB/////wNLDQAjhICAgABB0MfBgABqIgAgAUEBaiAAKAIAIgAgACABRiIBGzYCACABDQcMAQsgAEH+////A0YNAyABQYCAgIAEcQ0EI4SAgIAAQdDHwYAAaiIAIAFBgICAgARyIAAoAgAiACAAIAFGGzYCACAAIAFGDQQLIAAhAQwACwsDQCABQf////8DcSEAAkACQAJAIAFBgICAgARxIgINACAAQX9qQf3///8DSQ0BCwJAIABB/f///wNLDQAgAUGAgICABEkNAQsgAEH+////A0YNAyACDQQjhICAgABB0MfBgABqIgAgAUGAgICABHIgACgCACIAIAAgAUYiAhs2AgAgAg0EDAELI4SAgIAAQdDHwYAAaiIAIAFBAWogACgCACIAIAAgAUYiARs2AgAgAQ0FCyAAIQEMAAsLI4SAgIAAIgFBsNzAgABqQckAIAFBxMHBgABqEIaBgIAAAAsjhICAgABB0MfBgABqIgAgAUGAgICABHIjhoCAgABBAEEAEL+EgIAAGkEBIQIgACgCACIBQf////8HcUH/////A0cNAEGcfyEAAkADQCABQQBIDQEgAEUNAUEBIQIgAEEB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ADsACSAEIAc2AgwgBEEAOgAIIAcjhICAgABBwMHBgABqKAIAKAIIEYSAgIAAgICAgAANAyAEQQhqIQYMAQsgBEH/AToACCAEIAY2AgwjhICAgAAhByAGDQEgB0HgwcGAAGohBgsgACAGKQMANwIADAULIAMgBkkNAyACIAZqIQIgAyAGayEDCyADDQALCyAAQf8BOgAADAELIAYgAyADI4SAgIAAQazCwYAAahCigYCAAAALIARBEGoQg4CAgAAL+AEBAX8QgoCAgABBIGsiAxCDgICAACADIAI6AAcgAyOFgICAAEGLgICAAGqtQiCGIANBB2qthDcDCCAAQf8BOgAAIAMgATYCGCADIAApAgA3AxAgA0EQaiOEgICAACICQbzAwYAAaiACQYeDwIAAaiADQQhqEIyBgIAAIQIgAy0AECEBAkACQAJAIAJFDQAgAUH/AXFB/wFHDQEjhICAgAAiA0Hi2sCAAGpBrQEgA0GswMGAAGoQhoGAgAAACyABQf8BcUEDRw0BIAMoAhQiACAAKAIMEYOAgIAAgICAgAAMAQsgACADKQMQNwIACyADQSBqEIOAgIAAC1EBA38QgoCAgAAhACOEgICAAEHMx8GAAGoiASgCACECIAFBADYCAAJAIAJBAkcNACOEgICAAEHMx8GAAGpBAUEAEMCEgIAAGgsgABCDgICAAAsTAQF/EIKAgIAAIQAQn4OAgAAACxMBAX8QgoCAgAAhABCsg4CAAAALEwEBfxCCgICAACEAENaDgIAAAAufAQEBfxCCgICAAEEQayIDEIOAgIAAAkAgAiABaiIBIAJPDQBBAEEAEKqAgIAAAAsgA0EEaiAAKAIAIgIgACgCBCACQQF0IgIgASACIAFLGyICQQggAkEISxsiAhCug4CAAAJAIAMoAgRBAUcNACADKAIIIAMoAgwQqoCAgAAACyADKAIIIQEgACACNgIAIAAgATYCBCADQRBqEIOAgIAAC6wEAQV/EIKAgIAAIQQCQAJAIANBAE4NAEEBIQFBBCECQQAhAwwBCwJAAkACQAJAAkACQAJAIAFFDQACQCABQQggAUEISxtBf2pnIgUgA0F/amciBkcNACACIQYMBgsjhICAgABBiMbBgABqQSAgBmsiB0ECdGoiCCgCACIGDQNBASAHdCEIAkAjhICAgABBhMbBgABqKAIAIgYNAD8AIQYjhICAgABBhMbBgABqIAZBEHQiBjYCAAsCQCAGQQdqQXhxIgYgCGoiCD8AQRB0IgdNDQAgCCAHa0H//wNqQRB2QABBf0YNAgsjhICAgABBhMbBgABqIAg2AgAgBkUNAQwECyOEgICAAEGIxsGAAGpBICADQX9qZ2siAkECdGoiASgCACIGDQFBASACdCECAkAjhICAgABBhMbBgABqKAIAIgENAD8AIQEjhICAgABBhMbBgABqIAFBEHQiATYCAAsCQCABQQdqQXhxIgYgAmoiAT8AQRB0IgJNDQAgASACa0H//wNqQRB2QABBf0YNAQsjhICAgABBhMbBgABqIAE2AgAgBg0EC0EBIQEgAEEBNgIEDAQLIAEgBigCADYCAAwCCyAIIAYoAgA2AgALQSAgBWshBQJAIAFFDQAgBiACIAH8CgAACyACI4SAgIAAQYjGwYAAaiAFQQJ0aiIBKAIANgIAIAEgAjYCAAsgACAGNgIEQQAhAQtBCCECCyAAIAJqIAM2AgAgACABNgIAC+4BAQR/EIKAgIAAIQBBnH8hAQJAA0AgASECI4SAgIAAQczHwYAAaigCACIDQQFHDQEgAkEBaiEBIAINAAsLAkACQCADDQAjhICAgABBzMfBgABqIgIgAigCACIDQQEgAxs2AgAgA0UNAQsDQAJAIANBAkYNACOEgICAAEHMx8GAAGoiAigCACEBIAJBAjYCACABRQ0CCyOEgICAAEHMx8GAAGpBAiOGgICAAEEAQQAQv4SAgAAaQZx/IQIDQCACIgFBAWohAiOEgICAAEHMx8GAAGooAgAiA0EBRw0BIAFFDQEMAAsLCyAAEIOAgIAAC/cGAQd/EIKAgIAAQRBrIgIQg4CAgAAjhICAgAAhAyABKAIEIQQgASgCACEFIAAtAAAhBgJAAkAgA0GIxsGAAGooAiQiAA0AAkAjhICAgABBhMbBgABqKAIAIgENAD8AIQEjhICAgABBhMbBgABqIAFBEHQiATYCAAsCQAJAIAFBB2pBeHEiAEGABGoiAT8AQRB0IgNNDQAgASADa0H4/wNqQRB2QABBf0YNAQsjhICAgABBhMbBgABqIAE2AgAgAA0CC0EBQYAEEKqAgIAAAAsjhICAgABBiMbBgABqIAAoAgA2AiQLIAIgADYCCEGABCEBIAJBgAQ2AgQQgYCAgABBkICAgABqIQcCQAJAAkACQANAAkAgACABENeDgIAARQ0AIAIgABC8hICAACIDNgIMIAEgA0sNAiAAIQggASEDDAULI4SAgIAAIQMgBygCACEIAkAgA0HAwcGAAGooAgAgA0G0wcGAAGpGDQAjhICAgAAiA0HAwcGAAGogA0G0wcGAAGo2AgALIAhBxABHDQIgAiABNgIMIAJBBGogAUEBEK2DgIAAIAIoAgghACACKAIEIQEMAAsLAkAgAw0AQSBBICABQQggAUEISxtBf2oiAWdrIAFBAEgbIQFBASEIDAILAkBBICADQQggA0EISxtBf2pna0EgQSAgAUEIIAFBCEsbQX9qIgFnayABQQBIGyIBRw0AIAAhCAwDCwJAQQEgAxC2gICAACIIRQ0AIANFDQIgCCAAIAP8CgAADAILQQEgAxCqgICAAAALAkAgAUUNACAAI4SAgIAAQYjGwYAAakEgQSAgAUEIIAFBCEsbQX9qIgFnayABQQBIG0ECdGoiASgCADYCACABIAA2AgALQX8hAwwBCyAAI4SAgIAAQYjGwYAAaiABQQJ0aiIBKAIANgIAIAEgADYCAAsCQAJAAkACQCAFI4SAgIAAQbfdwIAAakERIAQoAgwiARGAgICAAICAgIAADQAgBkEBcQ0BIAUjhICAgABByN3AgABqQdgAIAERgICAgACAgICAAEUNAQtBASEBIANBAEoNAQwCC0EAIQEgA0EATA0BCyAII4SAgIAAQYjGwYAAakEgQSAgA0EIIANBCEsbQX9qIgBnayAAQQBIG0ECdGoiACgCADYCACAAIAg2AgALIAJBEGoQg4CAgAAgAQvKAQEBfxCCgICAAEGQCGsiAhCDgICAACACQQBBgAj8CwACQCAAIAJBgAgQu4SAgABBAEgNACACIAIQvISAgABBAWo2AoQII4WAgIAAIQAgAiACNgKACCACIABBjICAgABqrUIghiACQYAIaq2ENwOICCOEgICAACEAIAEoAgAgASgCBCAAQYeDwIAAaiACQYgIahCMgYCAACEBIAJBkAhqEIOAgIAAIAEPCyOEgICAACICQaDewIAAakElIAJB6MHBgABqEIaBgIAAAAs3AQJ/EIKAgIAAIQFBKyECAkAgAEF/aiIAQcoASw0AI4SAgIAAQZDfwIAAaiAAai0AACECCyACCxEBAX8QgoCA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g4CAAAALVwEDfxCCgICAACEBAkAgACgCACICQQFIDQAjhICAgAAhAyAAKAIEIgAgA0GIxsGAAGpBICACQQggAkEISxtBf2pna0ECdGoiAigCADYCACACIAA2AgALC3YBAX8QgoCAgAAhAgJAIAAoAgBBf0YNACABKAIAIAAoAgQgACgCCCABKAIEKAIMEYCAgIAAgICAgAAhACACEIOAgIAAIAAPCyABKAIAIAEoAgQgACgCDCgCACIAKAIAIAAoAgQQjIGAgAAhACACEIOAgIAAIAALqAMDAn8BfgF/EIKAgIAAQSBrIgIQg4CAgAACQCABKAIAQX9HDQAgASgCDCEDIAJBADYCGCACQoCAgIAQNwIQIAJBEGojhICAgABB5MDBgABqIAMoAgAiAygCACADKAIEEIyBgIAAGiACIAIoAhgiAzYCCCACIAIpAhAiBDcDACABIAM2AgggASAENwIACyABKAIIIQMgAUEANgIIIAEpAgAhBCABQoCAgIAQNwIAIAIgAzYCGCACIAQ3AxACQAJAI4SAgIAAQYjGwYAAaigCECIBDQACQCOEgICAAEGExsGAAGooAgAiAQ0APwAhASOEgICAAEGExsGAAGogAUEQdCIBNgIACwJAAkAgAUEHakF4cSIBQRBqIgM/AEEQdCIFTQ0AIAMgBWtB+P8DakEQdkAAQX9GDQELI4SAgIAAQYTGwYAAaiADNgIAIAENAgtBBEEMEIGBgIAAAAsjhICAgABBiMbBgABqIAEoAgA2AhALIAEgAigCGDYCCCABIAIpAxA3AgAgACOEgICAAEGcwsGAAGo2AgQgACABNgIAIAJBIGoQg4CAgAALrwECAn8BfhCCgICAAEEgayICEIOAgIAAAkAgASgCAEF/Rw0AIAEoAgwhAyACQQA2AhwgAkKAgICAEDcCFCACQRRqI4SAgIAAQeTAwYAAaiADKAIAIgMoAgAgAygCBBCMgYCAABogAiACKAIcIgM2AhAgAiACKQIUIgQ3AwggASADNgIIIAEgBDcCAAsgACABNgIAIAAjhICAgABBnMLBgABqNgIEIAJBIGoQg4CAgAALLQECfxCCgICAACECIAAjhICAgABBoNzAgABqIgMpAgg3AgggACADKQIANwIAC2oBAn8QgoCAgAAhAwJAAkACQCACIAAoAgAgACgCCCIEa00NACAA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AkEBSA0BIAIhBQsCQCAAKAIAIgQNACAFIQIMAwsgBCAEKQMAIAWtfDcDACAFIQIMAgsgAg0BCwJAIAAoAhAiBC0ABEEBcQ0AIAQoAgBFDQBBACECDAELIAAoAhggACgCFBGEgICAAICAgIAAIQILIANBEGoQg4CAgAAgAgteAQJ/EIKAgIAAIQICQAJAAkAgAUEPcQ4DAgECAAsQ1oOAgAAACyAAIAAoAgRBAXI2AgQLIAAgACgCBCIDQXFxQQhyIANBfXEgA0EEcRs2AgQgAhCDgICAACABQQR2C4sBAQN/EIKAgIAAIQECQCAAKAIEIgJFDQAgACgCACIDIQADQAJAIABBBGooAgBFDQAgACgCABDFhICAAAsgAEIANwIAAkAgAEEMaigCAEUNACAAQQhqKAIAEMWEgIAACyAAQQhqQgA3AgAgAEEQaiEAIAJBf2oiAg0ACyADEMWEgIAACyABEIOAgIAACykCAX8BfhCCgICAACEBIAAQhICAgAAiAkIgiD4CACABEIOAgIAAIAKnCxwBAX8QgoCAgAAhASAAEIWAgIAAIAEQg4CAgAALIgEBfxCCgICAACECIAAgARCGgICAACEBIAIQg4CAgAAgAQscAQF/EIKAgIAAIQEgABCHgICAACABEIOAgIAACyIBAX8QgoCAgAAhAiAAIAEQiICAgAAhASACEIOAgIAAIAELHAEBfxCCgICAACEBIAAQiYCAgAAgARCDgICAAAscAQF/EIKAgIAAIQEgABCKgICAACABEIOAgIAACxwBAX8QgoCAgAAhASAAEIuAgIAAIAEQg4CAgAALJAEBfxCCgICAACEDIAAgASACEIyAgIAAIQIgAxCDgICAACACCyABAX8QgoCAgAAhASAAEI2AgIAAIQAgARCDgICAACAACyABAX8QgoCAgAAhASAAEI6AgIAAIQAgARCDgICAACAACxwBAX8QgoCAgAAhASAAEI+AgIAAIAEQg4CAgAALHAEBfxCCgICAACEBIAAQkICAgAAgARCDgICAAAsgAQF/EIKAgIAAIQEgABCRgICAACEAIAEQg4CAgAAgAAscAQF/EIKAgIAAIQEgABCSgICAACABEIOAgIAACx4BAn8QgoCAgAAhABCTgICAACEBIAAQg4CAgAAgAQseAQF/EIKAgIAAIQIgACABEJSAgIAAIAIQg4CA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g4CAgAAgAEEEaiEDAkAgACgCBA0AIAJBCGoQ+YOAgAAgAEIANwIIIABCADcCECAAIAIoAgg2AgQgACACKAIMNgIYCyABIAA2AhggAUIANwMIIAFBAToABCABQQA2AgAgASADNgIQIAEjhYCAgABBtICAgABqNgIUIAJBEGoQg4CAgABBAAukAQEDfxCCgICAAEEQayIBEIOAgIAAAkACQCAAKAIYIgINAEEAIQMMAQtBACEDIAIgAUEOahDkg4CAACAAKAIYQgBBABCEhICAABogACgCGBDlg4CAACAAQQA2AhggAS0ADkEBRw0AQX8hAyABLQAPIgBBAksNACOEgICAACECENWDgIAAIAJB4N/AgABqIABqLQAANgIACyABQRBqEIOAgIAAIAMLGAEBfxCCgICAACECIAFBAEGQAfwLAEEACxEBAX8QgoCAgAAhAUGAgIAgC0wBAn8QgoCAgAAhAQJAIAAoAhwiAg0AAkAgAEEcaiIAEPyDgIAARQ0AIAAoAgAhAgwBC0F/IQIgAEF/NgIACyABEIOAgIAAIAJBAEoLUwECfxCCgICAACEBAkAgACgCHCICQQFIDQAgAhDpg4CAAAsgAEEIahDcg4CAAAJAIAAoAgQiAkUNACACEOeDgIAACyAAEMWEgIAAIAEQg4CAgAALoAEBAn8QgoCAgABBEGsiAhCDgICAACAAQQhqIQMCQCAAKAIIDQAgACACQQxqEOKDgIAAIAAoAiARhICAgACAgICAADYCBCAAQgA3AgwgAEIANwIUIAAgAigCDDYCCAsgASAANgIYIAEgAzYCECABQgA3AwggAUEBOgAEIAFBADYCACABI4WAgIAAQbWAgIAAajYCFCACQRBqEIOAgIAAQQALpAEBA38QgoCAgABBEGsiARCDgICAAAJAAkAgACgCBCICDQBBACEDDAELQQAhAyACIAFBDmoQ5oOAgAAgACgCBEIAQQAQhISAgAAaIAAoAgQQ54OAgAAgAEEANgIEIAEtAA5BAUcNAEF/IQMgAS0ADyIAQQJLDQAjhICAgAAhAhDVg4CAACACQeDfwIAAaiAAai0AADYCAAsgAUEQahCDgICAACADCxIBAX8QgoCAgAAhAUGAgICAAQtWAQN/EIKAgIAAIQECQCAAKAIcIgINAAJAIABBHGoiAyAAKAIkEYSAgIAAgICAgABFDQAgAygCACECDAELQX8hAiADQX82AgALIAEQg4CAgAAgAkEASgszAQF/IAAQgoCAgABB8MfBgAAjhICAgABqQYAIaiIBEIOAgIAAIAEQl4SAgAAQg4CAgAAL6gEBB38QgoCAgABBEGsiARCDgICAAAJAAkAjjICAgAANACAAI4OAgIAANgIAI4KAgIAAIQIMAQsCQAJAI4yAgIAAKAIAIgMNAEEEIQRBfyECDAELIANBAnQhBSOMgICAACgCBCECQQQhBANAAkAgAUEMaiACKAIAKAIAEYSAgIAAgICAgAAiBkUNACAFIAEoAgwiB2pBf2pBACAHa3EgBmohBSAHIAQgByAESxshBAsgAkEEaiECIANBf2oiAw0ACyAFQX9qIQILIAAgBDYCACACIARqQQAgBGtxIQILIAFBEGoQg4CAgAAgAgu9AQEFfxCCgICAAEEQayIBEIOAgIAAAkACQCOMgICAAA0AIAAQpYCAgAAMAQsjjICAgAAoAgAiAkUNACACQQJ0IABqIQMjjICAgAAoAgQhAANAAkAgAUEMaiAAKAIAKAIAEYSAgIAAgICAgAAiBEUNACADIAEoAgwiBWpBf2pBACAFa3EiAyAAKAIAKAIEEYOAgIAAgICAgAAgAyAEaiEDCyAAQQRqIQAgAkF/aiICDQALCyABQRBqEIOAgIAACwwBAX8QgoCAgAAhAAu6EQELfxCCgICAAEEQayIDEIOAgIAAQQAhBAJAAkACQAJAAkACQAJAAkACQCAADg4ABAACAQQDBQMFAwUGBwgLIANBDGoQlISAgAAhAAJAIAMoAgwiBEEDSw0AQQQhBCADQQQ2AgwLIANBCGogBCAAIARqQX9qQQAgBGtxIgUjhICAgABB8M/BgABqKAIAIgZqEMqEgIAADQcgAygCCCEHAkACQCOMgICAAA0AEIGAgIAAIQQgBxCAgICAAAwBCyAHIQQjjICAgAAiAigCACIARQ0AIAIoAgghCCAAQQNxIQlBACEBAkAgAEEESQ0AIABBfHEhCkEAIQJBACEBA0AgCCACaiIEKAIAIQsgBCAHIAJqIgAoAgA2AgAgACALNgIAIARBBGoiCygCACEMIAsgAEEEaiINKAIANgIAIA0gDDYCACAEQQhqIgsoAgAhDCALIABBCGoiDSgCADYCACANIAw2AgAgBEEMaiIEKAIAIQsgBCAAQQxqIgAoAgA2AgAgACALNgIAIAJBEGohAiAKIAFBBGoiAUcNAAsgByEEIAlFDQELIAFBAnQhBANAIAggBGoiACgCACECIAAgByAEaiIBKAIANgIAIAEgAjYCACAEQQRqIQQgCUF/aiIJDQALIAchBAsgBxCVhICAABCBgICAAEGUgICAAGogBDYCAAJAIAZFDQAgAygCCCAFaiECAkAgBkUNACACQQAgBvwLAAsCQBCBgICAAEGYgICAAGoiBCgCACAERg0AIARBADYCOCAEI42AgIAAIgBBACAAGzYCMCAEIAAjjoCAgABrQQAgABsiADYCNCAEI4SAgIAAIglB/M/BgABqKAIANgIMIAlB3MTBgABqIABBgICABCAAQYCAgARJGzYCACAEIAQ2AgAgBCAENgIIIAQgBDYCBAsgBCACNgJECwJAI4SAgIAAQfTPwYAAai0AAA0AI4SAgIAAQfTPwYAAakEBOgAAI4CAgIAAIQQMBwsjjoCAgAAhBCONgICAACIAIARrQQAgABsiBBDChICAACIARQ0HIAAgBGohBAwGCyOAgICAACEEAkACQCABIARHDQAjhICAgABB9M/BgABqQQA6AAAMAQsjjoCAgAAhBCABI42AgIAAIgAgBGtBACAAG2sQxYSAgAALAkAjjICAgAANABCBgICAACEAEIGAgIAAIQQgAEGUgICAAGooAgAQgICAgAAMBgsQgYCAgABBlICAgABqIgAoAgAhBEEAIQcgAEEANgIAI4yAgIAAIgIoAgAiAEUNBSACKAIIIQggAEEDcSEBAkAgAEEESQ0AIABBfHEhCkEAIQlBACEHA0AgCCAJaiIAKAIAIQsgACAEIAlqIgIoAgA2AgAgAiALNgIAIABBBGoiCygCACEMIAsgAkEEaiINKAIANgIAIA0gDDYCACAAQQhqIgsoAgAhDCALIAJBCGoiDSgCADYCACANIAw2AgAgAEEMaiIAKAIAIQsgACACQQxqIgIoAgA2AgAgAiALNgIAIAlBEGohCSAKIAdBBGoiB0cNAAsgAUUNBgsgB0ECdCEAA0AgCCAAaiICKAIAIQkgAiAEIABqIgcoAgA2AgAgByAJNgIAIABBBGohACABQX9qIgENAAwGCwsCQAJAI4yAgIAADQAQgYCAgAAhBCABEICAgIAADAELAkAjjICAgAAiACgCACIERQ0AIAAoAgghCCAEQQNxIQlBACEHAkAgBEEESQ0AIARBfHEhCkEAIQJBACEHA0AgCCACaiIEKAIAIQsgBCABIAJqIgAoAgA2AgAgACALNgIAIARBBGoiCygCACEMIAsgAEEEaiINKAIANgIAIA0gDDYCACAEQQhqIgsoAgAhDCALIABBCGoiDSgCADYCACANIAw2AgAgBEEMaiIEKAIAIQsgBCAAQQxqIgAoAgA2AgAgACALNgIAIAJBEGohAiAKIAdBBGoiB0cNAAsgCUUNAQsgB0ECdCEEA0AgCCAEaiIAKAIAIQIgACABIARqIgcoAgA2AgAgByACNgIAIARBBGohBCAJQX9qIgkNAAsLIAEhBAsQgYCAgABBlICAgABqIAQ2AgACQCOEgICAAEH0z8GAAGotAAANACOEgICAAEH0z8GAAGpBAToAACOAgICAACEEDAULI46AgIAAIQQjjYCAgAAiACAEa0EAIAAbIgQQwoSAgAAiAEUNBSAAIARqIQQMBAsCQCOEgICAAEH0z8GAAGotAAANACOEgICAAEH0z8GAAGpBAToAACOAgICAACEEDAQLI46AgIAAIQQjjYCAgAAiACAEa0EAIAAbIgQQwoSAgAAiAEUNBCAAIARqIQQMAwsQloSAgAACQAJAI4yAgIAADQAQgYCAgAAhBBCBgICAACEIIARBlICAgABqKAIAEICAgIAADAELEIGAgIAAQZSAgIAAaiIEKAIAIQhBACEHIARBADYCACOMgICAACIAKAIAIgRFDQAgACgCCCELIARBA3EhCQJAIARBBEkNACAEQXxxIQZBACECQQAhBwNAIAsgAmoiBCgCACEMIAQgCCACaiIAKAIANgIAIAAgDDYCACAEQQRqIgwoAgAhDSAMIABBBGoiCigCADYCACAKIA02AgAgBEEIaiIMKAIAIQ0gDCAAQQhqIgooAgA2AgAgCiANNgIAIARBDGoiBCgCACEMIAQgAEEMaiIAKAIANgIAIAAgDDYCACACQRBqIQIgBiAHQQRqIgdHDQALIAlFDQELIAdBAnQhBANAIAsgBGoiACgCACECIAAgCCAEaiIHKAIANgIAIAcgAjYCACAEQQRqIQQgCUF/aiIJDQALCyAIEMWEgIAACyOAgICAACEEAkAgASAERw0AQQAhBCOEgICAAEH0z8GAAGpBADoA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dXQgb2YgcmFuZ2UgZm9yIHNsaWNlIG9mIGxlbmd0aCDAABByYW5nZSBlbmQgaW5kZXggwCIgb3V0IG9mIHJhbmdlIGZvciBzbGljZSBvZiBsZW5ndGggwADAAjogwAAvcnVzdGMvMjQ5YzFlNGUzMTExMWI1NGFkMjQ4M2NmZDRjZWEwNmM3MDIwYzY1My9saWJyYXJ5L2FsbG9jL3NyYy9jb2xsZWN0aW9ucy9idHJlZS9tYXAvZW50cnkucnMAL3J1c3RjLzI0OWMxZTRlMzExMTFiNTRhZDI0ODNjZmQ0Y2VhMDZjNzAyMGM2NTMvbGlicmFyeS9zdGQvc3JjL3N5cy9pby9lcnJvci91bml4LnJzAC9ydXN0Yy8yNDljMWU0ZTMxMTExYjU0YWQyNDgzY2ZkNGNlYTA2YzcwMjBjNjUzL2xpYnJhcnkvc3RkL3NyYy9zeXMvc3luYy9yd2xvY2svZnV0ZXgucnMAL3J1c3RjLzI0OWMxZTRlMzExMTFiNTRhZDI0ODNjZmQ0Y2VhMDZjNzAyMGM2NTMvbGlicmFyeS9jb3JlL3NyYy9zbGljZS9zb3J0L3NoYXJlZC9zbWFsbHNvcnQucnMAL3J1c3RjLzI0OWMxZTRlMzExMTFiNTRhZDI0ODNjZmQ0Y2VhMDZjNzAyMGM2NTMvbGlicmFyeS9jb3JlL3NyYy9zbGljZS9zb3J0L3N0YWJsZS9xdWlja3NvcnQucnMAL3J1c3RjLzI0OWMxZTRlMzExMTFiNTRhZDI0ODNjZmQ0Y2VhMDZjNzAyMGM2NTMvbGlicmFyeS9hbGxvYy9zcmMvZm10LnJzAC9Vc2Vycy91c2VyLXJvZHJpL0hvbWUvRGV2L0pSZW5kZXIvcnVudGltZS9zcmMvdGVzcy5ycwAvcnVzdGMvMjQ5YzFlNGUzMTExMWI1NGFkMjQ4M2NmZDRjZWEwNmM3MDIwYzY1My9saWJyYXJ5L2NvcmUvc3JjL3NsaWNlL2l0ZXIucnMAL3J1c3RjLzI0OWMxZTRlMzExMTFiNTRhZDI0ODNjZmQ0Y2VhMDZjNzAyMGM2NTMvbGlicmFyeS9jb3JlL3NyYy9zdHIvcGF0dGVybi5ycwAvVXNlcnMvdXNlci1yb2RyaS9Ib21lL0Rldi9KUmVuZGVyL3J1bnRpbWUvc3JjL2NvaW4ucnMAL1VzZXJzL3VzZXItcm9kcmkvSG9tZS9EZXYvSlJlbmRlci9ydW50aW1lL3NyYy9nZW9tLnJzAC9Vc2Vycy91c2VyLXJvZHJpL0hvbWUvRGV2L0pSZW5kZXIvcnVudGltZS9zcmMvZGwucnMAL1VzZXJzL3VzZXItcm9kcmkvSG9tZS9EZXYvSlJlbmRlci9ydW50aW1lL3NyYy9maXNoLnJzAC9ydXN0Yy8yNDljMWU0ZTMxMTExYjU0YWQyNDgzY2ZkNGNlYTA2YzcwMjBjNjUzL2xpYnJhcnkvc3RkL3NyYy9wYW5pY2tpbmcucnMAL1VzZXJzL3VzZXItcm9kcmkvSG9tZS9EZXYvSlJlbmRlci9ydW50aW1lL3NyYy9yaWcucnMAL3J1c3RjLzI0OWMxZTRlMzExMTFiNTRhZDI0ODNjZmQ0Y2VhMDZjNzAyMGM2NTMvbGlicmFyeS9jb3JlL3NyYy9pby93cml0ZS5ycwAvcnVzdGMvMjQ5YzFlNGUzMTExMWI1NGFkMjQ4M2NmZDRjZWEwNmM3MDIwYzY1My9saWJyYXJ5L2FsbG9jL3NyYy9jb2xsZWN0aW9ucy9idHJlZS9ub2RlLnJzAC9ydXN0Yy8yNDljMWU0ZTMxMTExYjU0YWQyNDgzY2ZkNGNlYTA2YzcwMjBjNjUzL2xpYnJhcnkvY29yZS9zcmMvYnl0ZV9zdHIvbW9kLnJzAC9ydXN0Yy8yNDljMWU0ZTMxMTExYjU0YWQyNDgzY2ZkNGNlYTA2YzcwMjBjNjUzL2xpYnJhcnkvY29yZS9zcmMvc3RyL21vZC5ycwAvcnVzdGMvMjQ5YzFlNGUzMTExMWI1NGFkMjQ4M2NmZDRjZWEwNmM3MDIwYzY1My9saWJyYXJ5L2FsbG9jL3NyYy9yYXdfdmVjL21vZC5ycwAvcnVzdGMvMjQ5YzFlNGUzMTExMWI1NGFkMjQ4M2NmZDRjZWEwNmM3MDIwYzY1My9saWJyYXJ5L3N0ZC9zcmMvdGhyZWFkL2lkLnJzAC9Vc2Vycy91c2VyLXJvZHJpL0hvbWUvRGV2L0pSZW5kZXIvcnVudGltZS9zcmMvanJiLnJzAC9Vc2Vycy91c2VyLXJvZHJpL0hvbWUvRGV2L0pSZW5kZXIvcnVudGltZS9zcmMvbGliLnJzAAZ0dXJuLmvABi5vcmRlcgAGdHVybi5rwAMubW4ABnR1cm4ua8ACLm0ALwARc3RhcnQgYnl0ZSBpbmRleCDAJiBpcyBub3QgYSBjaGFyIGJvdW5kYXJ5OyBpdCBpcyBpbnNpZGUgwAggKGJ5dGVzIMALIG9mIHN0cmluZykAD2VuZCBieXRlIGluZGV4IMAmIGlzIG5vdCBhIGNoYXIgYm91bmRhcnk7IGl0IGlzIGluc2lkZSDACCAoYnl0ZXMgwAsgb2Ygc3RyaW5nKQAmY29weV9mcm9tX3NsaWNlOiBzb3VyY2Ugc2xpY2UgbGVuZ3RoICjAKykgZG9lcyBub3QgbWF0Y2ggZGVzdGluYXRpb24gc2xpY2UgbGVuZ3RoICjAASkAFGluc2VydGlvbiBpbmRleCAoaXMgwBcpIHNob3VsZCBiZSA8PSBsZW4gKGlzIMABKQAScmVtb3ZhbCBpbmRleCAoaXMgwBYpIHNob3VsZCBiZSA8IGxlbiAoaXMgwAEpABVtZW1vcnkgYWxsb2NhdGlvbiBvZiDARyBieXRlcyBmYWlsZWQKc2tpcHBpbmcgYmFja3RyYWNlIHByaW50aW5nIHRvIGF2b2lkIHBvdGVudGlhbCByZWN1cnNpb24KABVtZW1vcnkgYWxsb2NhdGlvbiBvZiDADiBieXRlcyBmYWlsZWQKAAxwYW5pY2tlZCBhdCDAAjoKwDMKdGhyZWFkIHBhbmlja2VkIHdoaWxlIHByb2Nlc3NpbmcgcGFuaWMuIGFib3J0aW5nLgoACQp0aHJlYWQgJ8ADJyAowA4pIHBhbmlja2VkIGF0IMACOgrAAQoAGWFib3J0aW5nIGR1ZSB0byBwYW5pYyBhdCDAAjoKwAEKAEVycm9yAAB4AwAAMAUgAA4HYAFJEuACnRZgKBYfYC0qJCA3dCtgPPQs4DyNpCA9LKbgQ6TXYERu+iBL0P3gSzcHIU6aI2FbRCUhhYcmYYWQL6GFVjTBhftDIYZHRmGGAGGhhgBowYY5agGHQG0hh9uMAYqSkWGM8K8hjSmxgY38smGOALyhjwDMwY+0zgGRRtJhkafWYZPM12GZjNqhmQDf4ZmQ4sGa0OQBnnHswZ4A8IGi2vaBq1j6oa4AAOKx4KZCtB+4YrSuzqK04evitF7uIrUA+GK1HvqCtQAAo7VLE8O1ejTjtQDQI7ZA/EO2/v9jtv7/lLYAAgYEBwEBARQBAAEmATgBOQYbBAYLAAE8AmUOOwIxAg8BHAIBAQsFIgXtAQgCAgIWAQcBAQMEAgkCAgIECAEEAgEFAhkCAwEGBAICFgEHAQIBAgECAgEBBQQCAgMDAQcEAQEHEQoDAQkBAwEWAQcBAgEFAgoBAwEDAgEPBAIMBwcBAwEIAgICFgEHAQIBBQIJAgICAwUFBAIBBQISCgIBBgMDAQQDAgEBAQIDAgMDAwwEBQMDAQQCAQYBDhUFDQEDARcBEAIJAQMBBAcCAQMBAgIEAgoHFgEDARcBCgEFAgkBAwEEBwIFAwEEAgoBAwwNAQMBMwEDAQYEEAIaAQMBEgMYAQkBAQIHAwEEBgEBAQgGCgIDDDoEHSUCAQEBBQEYAQEBFwIFAQEBBwEKAgQgSAEkBCcBJAEPAQ0lxgEBBQECAAEEAgcBAQEEAikBBAIhAQQCBwEBAQQCDwE5AQQCQwIgAxoGVgIGAgADWQcWCRgJFAwNAQMBAgxeAgoGCgYaBlkHKwVGCh8BDAQMBAEDKgIFCywEGgYLAz4CQQEdAgsGCgYOAkEPTQGmCDwDDwM+BSsCCwgrBQACBgImAgYCCAEBAQEBAQEfAjUBDwEOAgYBEwIDAQkBZQEMAlELIQ+MBAAWCxUAAgAFLQEBBQECOAcCDhgJBwEHAQcBBwEHAQcBBwEHAX4CBBwaAVkM1hpQAVYCZwUrAV4BVgkwAQADNwkAFLgI3gQBDjwDCgY4CEYIDAZ0Cx4DTgELBCEBNwkOAgoCZxgcCgYCBgIGCQcBBwE+An4CCgYADBcEMQQAAmomBwwFBRoBBQEBAQIBAgEAICoGMwETAQQEBQGHAgEBvgMGAgYCBgIDAwcBBwoFAgwBGgETAQIBDwIOInsFAwQtA1gBDQMBLy6CHQMxDxwEJAkeBSsFHgElBA4qngIKBiQEJAQoCDQLDAEPAQcBAgELAQ8BBwECAzQMAAkWCggYBgEqAQ5ABgIBASwBAgMBAhcBSAgJMBMBAgUhAxsFGyY4BBQCMgECBQgBAwEdAgMECgcJB0AgJwQMCTYDHQIbBRoHBAwHUEk3Mw0zBy4ICgYmAx0IAtAfASoBAwICEAYBJgE4CCoWGiYcFBcJTgQkCUQKAQIZBwoGNQESCCcJYAEUCxIBLz4HAQEBBAEPAQsGOwUKBgQBCAICAhYBBwECAQUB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LjUpIHtxLnkrPWJlbmR5KEwscC54KTsgfWxldCBoPXZlYzNmKHEsMS4wKTtsZXQgej1kb3QoTC5yMi54eXosaCk7cmV0dXJuIHZlYzJmKGRvdChMLnIwLnh5eixoKSxkb3QoTC5yMS54eXosaCkpIC96OyB9IEB2ZXJ0ZXggZm4gdnMoQGJ1aWx0aW4odmVydGV4X2luZGV4KXZpOnUzMiwgQGJ1aWx0aW4oaW5zdGFuY2VfaW5kZXgpY2k6dTMyKSAtPlZPe2xldCBjPUNbY2ldO3ZhciBwOnZlYzJmO3ZhciBpZD1jLmlkO3ZhciBhPTEuMDt2YXIgZT12ZWMyZigwLjApO3ZhciBodz0wLjA7aWYoYy5rPT0wdSkge2xldCBvPWMuZmlyc3QrICh2aS8zdSkgKjR1O2xldCBjbj12aSUzdTtsZXQgYW49R1tvKzJ1XTt2YXIgcz1vO2lmKGNuPT0wdSkge3M9YW47IH1lbHNlIGlmKGNuPT0ydSkge3M9bys0dTtpZihHW3MrMnVdICE9YW4pIHtzPW87IH0gfXA9ZzIocyk7aWQ9R1tvKzN1XTsgfWVsc2UgaWYoYy5rPT00dSkge2xldCBvPXZpKjR1O3A9dmVjMmYoYml0Y2FzdDxmMzI+KERbb10pLGJpdGNhc3Q8ZjMyPihEW28rMXVdKSk7aWQ9RFtvKzJ1XTthPWJpdGNhc3Q8ZjMyPihEW28rM3VdKTsgfWVsc2UgaWYoYy5rPD0ydSkge2xldCBvPWMuZmlyc3QrICh2aS8zdSkgKjN1O2xldCBjbj12aSUzdTtsZXQgYW49R1tvKzJ1XTt2YXIgcz1vO2lmKGNuPT0wdSkge3M9YW47IH1lbHNlIGlmKGNuPT0ydSkge3M9byszdTtpZihHW3MrMnVdICE9YW4pIHtzPW87IH0gfXA9ZzIocyk7IH1lbHNle2h3PWMuaHc7aWYodmk8Yy5zcGxpdCkge2xldCBvPWMuZmlyc3QrICh2aS82dSkgKjR1O2xldCBjbj12aSU2dTtsZXQgdD1nMihvKzJ1KTtpZih0Lng9PTAuMCYmdC55PT0wLjApIHtwPWcyKG8pOyB9ZWxzZXtwPXNlbGVjdChnMihvKSxnMihvKzR1KSxjbj09MnV8fGNuPT0zdXx8Y249PTV1KTtlPXNlbGVjdCh0LCAtdCxjbj09MXV8fGNuPT00dXx8Y249PTV1KTsgfSB9ZWxzZXtsZXQgaj12aS1jLnNwbGl0O2xldCBrPSAoaiU0OHUpIC8zdTtsZXQgY249aiUzdTtwPWcyKGMuZGYrIChqLzQ4dSkgKjJ1KTtpZihjbj09MXUpIHtlPWcyKGsqMnUpOyB9ZWxzZSBpZihjbj09MnUpIHtlPWcyKGsqMnUrMnUpOyB9IH0gfWxldCBMPUx5W2lkPj4yMHVdO3ZhciBvPXBsYWNlKEwscCk7aWYoaHc+MC4wKSB7bGV0IHI9aHcqTC5yMS53O2xldCBtPWRvdChlLGUpO2lmKG0+Mi4wKSB7bys9ZSowLjUqcjsgfWVsc2UgaWYobT4wLjI1KSB7bGV0IGQ9cGxhY2UoTCxwK2UqMC4wMSkgLW87bys9bm9ybWFsaXplKHZlYzJmKC1kLnksZC54KSkgKnI7IH0gfXZhciB2OlZPO3YucG9zPXZlYzRmKG8qVS54eStVLnp3LDAuMCwxLjApO3Yudz1wO3YuaWQ9aWQmMHhGRkZGRnU7di5hPWEqTC5yMC53O3JldHVybiB2OyB9Zm4gb2ZmKGI6dTMyLGs6dTMyKSAtPmYzMntyZXR1cm4gUFtiKzE2dStrLzR1XVtrJTR1XTsgfWZuIGVyZjcoeDpmMzIpIC0+ZjMye2xldCBzPXNpZ24oeCk7bGV0IGE9YWJzKHgpO2xldCB0PTEuMCthKiAoMC4yNzgzOTMrYSogKDAuMjMwMzg5K2EqICgwLjAwMDk3MithKjAuMDc4MTA4KSkpO3JldHVybiBzKiAoMS4wLTEuMC8gKHQqdCp0KnQpKTsgfWZuIGlnbihwOnZlYzJmKSAtPmYzMntyZXR1cm4gZnJhY3QoNTIuOTgyOTE4OSpmcmFjdChkb3QocCx2ZWMyZigwLjA2NzExMDU2LDAuMDA1ODM3MTUpKSkpOyB9IEBmcmFnbWVudCBmbiBmcyhpOlZPKSAtPiBAbG9jYXRpb24oMCl2ZWM0ZntsZXQgYj1pLmlkKjIwdTtsZXQgaD1QW2JdO2xldCB0eT11MzIoaC54KTt2YXIgYz1QW2IrNHVdO2lmKHR5PT0xdXx8dHk9PTJ1KSB7bGV0IHIwPVBbYisxdV07bGV0IHIxPVBbYisydV07bGV0IHE9UFtiKzN1XTtsZXQgZz12ZWMyZihkb3QocjAueHksaS53KSArcjAueixkb3QocjEueHksaS53KSArcjEueik7dmFyIHQ6ZjMyO2lmKHR5PT0xdSkge2xldCBkPXEuenctcS54eTt0PWRvdChnLXEueHksZCkgL2RvdChkLGQpOyB9ZWxzZXt0PWxlbmd0aChnLXEueHkpIC9xLno7IH10PWNsYW1wKHQsMC4wLDEuMCk7bGV0IG49dTMyKGgueSk7Zm9yKHZhciBrPTF1O2s8bjtrKyspIHtsZXQgbzA9b2ZmKGIsay0xdSk7bGV0IG8xPW9mZihiLGspO2lmKHQ+PW8wKSB7dmFyIGY9MS4wO2lmKG8xPm8wKSB7Zj1jbGFtcCgodC1vMCkgLyAobzEtbzApLDAuMCwxLjApOyB9Yz1taXgoUFtiKzR1K2stMXVdLFBbYis0dStrXSxmKTsgfSB9IH1lbHNlIGlmKHR5PT0zdSkge2xldCBxPVBbYiszdV07bGV0IHJzPVBbYisxNnVdO2xldCBkMj1hYnMoaS53LXEueHkpIC1xLnp3K3ZlYzJmKHJzLngpO2xldCBkPWxlbmd0aChtYXgoZDIsdmVjMmYoMC4wKSkpICttaW4obWF4KGQyLngsZDIueSksMC4wKSAtcnMueDtjPXZlYzRmKGMucmdiLGMuYSowLjUqICgxLjAtZXJmNyhkLyAocnMueSoxLjQxNDIxMzU2KSkpKTsgfWxldCBhPWMuYSppLmE7dmFyIGR6PTAuMDtpZih0eT49MXUmJnR5PD0zdSkge2R6PSAoaWduKGkucG9zLnh5KSAtMC41KSAvMjU1LjAqbWluKDEuMCxhKjE2LjApOyB9cmV0dXJuIHZlYzRmKGMucmdiKmErZHosYSk7IH1idW5kbGVubyByb29tz/dTPotsZz4AAIA+AACAPwAAgD8AAIA/AACAPwAAgD8qcGVyc3AAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAP3Bpdm90LnkxcGl2b3QueTBwaXZvdC5ncGl2b3QudHRpbHR0YWlsZG9yc2FsX2ZpbmFuYWxfZmlucGVsdmljX2ZpbnBlY3RvcmFsX2ZpbmZpc2hleWVfc3licm93YmVuZG5taWQgPiBsZW4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgL8AAIC/dHVybi5uYmxpbmsAAADAQWV5ZWJlbmQuYXR0YWNoZWRwaXZvdC5zaGFkb3dzd2ltLmZpc2hzd2ltLm5jaGFzZWFycml2ZWZwc8MgAABpAgAAX3NoYWRlX2hpZ2hsaWdodF9jYXN0YXNzZXJ0aW9uIGZhaWxlZDogY291bnQgPiAwYXNzZXJ0aW9uIGZhaWxlZDogb2xkX3JpZ2h0X2xlbiArIGNvdW50IDw9IENBUEFDSVRZYXNzZXJ0aW9uIGZhaWxlZDogb2xkX2xlZnRfbGVuID49IGNvdW50YXNzZXJ0aW9uIGZhaWxlZDogb2xkX2xlZnRfbGVuICsgY291bnQgPD0gQ0FQQUNJVFlhc3NlcnRpb24gZmFpbGVkOiBvbGRfcmlnaHRfbGVuID49IGNvdW50aW50ZXJuYWwgZXJyb3I6IGVudGVyZWQgdW5yZWFjaGFibGUgY29kZTogZW1wdHkgaW50ZXJuYWwgbm9kZWVvZnZhcmludGFzc2VydGlvbiBmYWlsZWQ6IGlkeCA8IENBUEFDSVRZYXNzZXJ0aW9uIGZhaWxlZDogZWRnZS5oZWlnaHQgPT0gc2VsZi5oZWlnaHQgLSAxbm8gbm9kZXNub2RlIGtpbmRzZWN0aW9udmVyc2lvbm1hZ2ljAAAAgD8AAIC/AACAPwAAgD8AAIC/AACAPwAAgL8AAIC/bm8gZW50cnkgZm91bmQgZm9yIGtleXN0cnVjdCBVbml7czp2ZWM0ZixkOnZlYzRmfSBAZ3JvdXAoMCkgQGJpbmRpbmcoMCl2YXI8dW5pZm9ybT51OlVuaTtzdHJ1Y3QgR3B7bzp2ZWM0ZixjOnZlYzRmfSBAZ3JvdXAoMCkgQGJpbmRpbmcoMSl2YXI8c3RvcmFnZSxyZWFkPkc6YXJyYXk8R3A+O3N0cnVjdCBWT3sgQGJ1aWx0aW4ocG9zaXRpb24pcG9zOnZlYzRmLCBAbG9jYXRpb24oMClzcDp2ZWMyZiwgQGxvY2F0aW9uKDEpY29sOnZlYzRmLCBAbG9jYXRpb24oMikgQGludGVycG9sYXRlKGZsYXQpZzp1MzJ9IEB2ZXJ0ZXggZm4gdnMoQGxvY2F0aW9uKDApcDp2ZWMyZiwgQGxvY2F0aW9uKDEpYzp2ZWM0ZiwgQGxvY2F0aW9uKDIpZzp1MzIpIC0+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IGJ5IHBlZXIAT3BlcmF0aW9uIHRpbWVkIG91dABDb25uZWN0aW9uIHJlZnVzZWQASG9zdCBpcyB1bnJlYWNoYWJsZQBBZGRyZXNzIGluIHVzZQBCcm9rZW4gcGlwZQBJL08gZXJyb3IATm8gc3VjaCBkZXZpY2Ugb3IgYWRkcmVzcwBObyBzdWNoIGRldmljZQBOb3QgYSBkaXJlY3RvcnkASXMgYSBkaXJlY3RvcnkAVGV4dCBmaWxlIGJ1c3kARXhlYyBmb3JtYXQgZXJyb3IASW52YWxpZCBhcmd1bWVudABBcmd1bWVudCBsaXN0IHRvbyBsb25nAFN5bWJvbGljIGxpbmsgbG9vcABGaWxlbmFtZSB0b28gbG9uZwBUb28gbWFueSBvcGVuIGZpbGVzIGluIHN5c3RlbQBObyBmaWxlIGRlc2NyaXB0b3JzIGF2YWlsYWJsZQBCYWQgZmlsZSBkZXNjcmlwdG9yAE5vIGNoaWxkIHByb2Nlc3MAQmFkIGFkZHJlc3MARmlsZSB0b28gbGFyZ2UAVG9vIG1hbnkgbGlua3MATm8gbG9ja3MgYXZhaWxhYmxlAFJlc291cmNlIGRlYWRsb2NrIHdvdWxkIG9jY3VyAFN0YXRlIG5vdCByZWNvdmVyYWJsZQBQcmV2aW91cyBvd25lciBkaWVkAE9wZXJhdGlvbiBjYW5jZWxlZABGdW5jdGlvbiBub3QgaW1wbGVtZW50ZWQATm8gbWVzc2FnZSBvZiBkZXNpcmVkIHR5cGUASWRlbnRpZmllciByZW1vdmVkAExpbmsgaGFzIGJlZW4gc2V2ZXJlZABQcm90b2NvbCBlcnJvcgBCYWQgbWVzc2FnZQBOb3QgYSBzb2NrZXQARGVzdGluYXRpb24gYWRkcmVzcyByZXF1aXJlZABNZXNzYWdlIHRvbyBsYXJnZQBQcm90b2NvbCB3cm9uZyB0eXBlIGZvciBzb2NrZXQAUHJvdG9jb2wgbm90IGF2YWlsYWJsZQBQcm90b2NvbCBub3Qgc3VwcG9ydGVkAE5vdCBzdXBwb3J0ZWQAQWRkcmVzcyBmYW1pbHkgbm90IHN1cHBvcnRlZCBieSBwcm90b2NvbABBZGRyZXNzIG5vdCBhdmFpbGFibGUATmV0d29yayBpcyBkb3duAE5ldHdvcmsgdW5yZWFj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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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AAAAOQAAABoFEAA2AAAAXwAAACYAAAAaBRAANgAAAGIAAAAyAAAAGgUQADYAAABiAAAAOQAAAHInEAAEAAAAdicQAAoAAACAJxAACAAAAIgnEAAKAAAAkicQAAwAAAAaBRAANgAAAGMAAAClAAAAGgUQADYAAABkAAAAYAAAABoFEAA2AAAAZQAAAKIAAAAaBRAANgAAAGUAAACoAAAAGgUQADYAAABlAAAArgAAABoFEAA2AAAAZQAAALQAAAAaBRAANgAAAGYAAAAbAAAAGgUQADYAAABmAAAAIwAAABoFEAA2AAAAZgAAADEAAAAaBRAANgAAAGYAAAA5AAAAGgUQADYAAABmAAAASAAAABoFEAA2AAAAXQAAAEAAAAAaBRAANgAAAFoAAACKAAAAGgUQADYAAABaAAAAkAAAABoFEAA2AAAARQAAAEIAAAAaBRAANgAAAEYAAABDAAAAGgUQADYAAABMAAAAHgAAABoFEAA2AAAA8AAAAEoAAAAaBRAANgAAAHEAAAA8AAAAGgUQADYAAAA0AQAAHQAAABoFEAA2AAAANAEAADIAAAAaBRAANgAAADUBAAAmAAAAGgUQADYAAABBAQAANgAAABoFEAA2AAAARQEAADAAAAAaBRAANgAAAEsBAAAvAAAAGgUQADYAAABMAQAAEwAAABoFEAA2AAAAVgEAAA8AAAAaBRAANgAAAFEBAAAeAAAAGgUQADYAAAAiAQAAKgAAABoFEAA2AAAAIgEAAFoAAAAaBRAANgAAACQBAAATAAAAGgUQADYAAAB4AAAAYwAAABoFEAA2AAAAeAAAAJMAAAAaBRAANgAAAHgAAACyAAAAGgUQADYAAAB2AAAAOAAAABoFEAA2AAAAdgAAAE0AAAAaBRAANgAAAHYAAACVAAAAIQYQAFsAAABbBgAACQAAACEGEABbAAAAZAYAAA0AAAAhBhAAWwAAAGUGAAANAAAAIQYQAFsAAACUBgAAFgAAACEGEABbAAAAmwYAAAkAAAAhBhAAWwAAAKQGAAANAAAAIQYQAFsAAAClBgAADQAAACEGEABbAAAA1QYAABYAAAAhBhAAWwAAACcFAAAjAAAAIQYQAFsAAACuBQAAHwAAAO4HEAA1AAAAGgEAAB0AAADuBxAANQAAAPsAAAAaAAAA7gcQADUAAAABAQAAJQAAAO4HEAA1AAAABgEAADgAAADuBxAANQAAAA8BAAAtAAAA7gcQADUAAAD2AAAAHgAAAOUEEAA0AAAAQAAAAFMAAADlBBAANAAAAE0AAAAeAAAA5QQQADQAAABRAAAAVgAAAOUEEAA0AAAAUgAAACQAAADlBBAANAAAAC8AAAArAAAA5QQQADQAAABiAAAAIgAAAOUEEAA0AAAAaAAAABQAAAAhBhAAWwAAANcCAAAJAAAAIQYQAFsAAADwAgAACQAAACEGEABbAAAA9AIAAAkAAADlBBAANAAAAEUCAADkAAAA5QQQADQAAABHAgAA9QAAAOUEEAA0AAAAUQIAAB0AAADlBBAANAAAAFICAACrAAAA5QQQADQAAACUAAAAIAAAAOUEEAA0AAAAmAAAACcAAADlBBAANAAAAJkAAAAbAAAA5QQQADQAAACcAAAASAAAAOUEEAA0AAAAnwAAACEAAADlBBAANAAAAKkAAAA5AAAA5QQQADQAAACpAAAAIAAAAOUEEAA0AAAArQAAAD0AAADlBBAANAAAALMAAAAnAAAA5QQQADQAAAC2AAAAHQAAAOUEEAA0AAAAsQAAACEAAADlBBAANAAAALEAAABVAAAA5QQQADQAAACyAAAARAAAAOUEEAA0AAAAsgAAAFAAAADlBBAANAAAAHICAAA/AAAA5QQQADQAAAAwAgAANAAAAOUEEAA0AAAA6wAAAFYAAADlBBAANAAAAAEBAABnAAAA5QQQADQAAAASAQAAfwAAAOUEEAA0AAAAFgEAAGEAAADlBBAANAAAABABAACDAAAA5QQQADQAAAAkAQAALAAAAOUEEAA0AAAAJAEAAIAAAADlBBAANAAAAB4BAAAsAAAA5QQQADQAAAAeAQAAqgAAAOUEEAA0AAAAIAEAAE0AAADlBBAANAAAABwBAAAsAAAA5QQQADQAAAAcAQAAhwAAAOUEEAA0AAAAHQEAAOEAAADlBBAANAAAACgCAABuAAAA5QQQADQAAAB6AAAAJAAAAOUEEAA0AAAAegAAAEIAAADlBBAANAAAAHoAAABSAAAA5QQQADQAAAB7AAAARwAAAOUEEAA0AAAAvAAAAEoAAAC4BxAANQAAADYAAAAzAAAAuAcQADUAAAAyAAAAPAAAALgHEAA1AAAASQAAAFEAAACeBRAANQAAAD4AAAAGAAAAdwQQADYAAAANAAAAEwAAAHcEEAA2AAAADQAAABwAAAB3BBAANgAAAA4AAAAmAAAAGgUQADYAAAAaAAAACgAAABoFEAA2AAAAGgAAAB8AAACuBBAANgAAAN4AAAA2AAAArgQQADYAAADeAAAAQQAAAK4EEAA2AAAA3gAAAEwAAACuBBAANgAAANoAAAAYAAAArgQQADYAAADaAAAAHwAAAK4EEAA2AAAA2gAAACYAAACuBBAANgAAANUAAACJAAAArgQQADYAAADVAAAAjwAAAK4EEAA2AAAAhwAAABcAAACuBBAANgAAADYAAAAyAAAArgQQADYAAAAcAAAAHgAAAK4EEAA2AAAAHgAAACgAAACuBBAANgAAADEAAAAfAAAArgQQADYAAAAnAAAATgAAAK4EEAA2AAAAIQAAAEMAAACuBBAANgAAAEkAAABAAAAArgQQADYAAABNAAAAMAAAAK4EEAA2AAAAVgAAACAAAACuBBAANgAAAFkAAAAmAAAArgQQADYAAAD6AAAARgAAAK4EEAA2AAAA+gAAAIUAAACuBBAANgAAAAABAABDAAAArgQQADYAAAABAQAAcwAAAK4EEAA2AAAApAAAACAAAACuBBAANgAAAKQAAAA6AAAArgQQADYAAACkAAAAVAAAAK4EEAA2AAAAngAAABYAAACuBBAANgAAAJ4AAAAdAAAArgQQADYAAACeAAAAJAAAAK4EEAA2AAAAvwAAACQAAACuBBAANgAAAL8AAAAvAAAArgQQADYAAAC/AAAAOgAAAK4EEAA2AAAAuQAAABYAAACuBBAANgAAALkAAAAdAAAArgQQADYAAAC5AAAAJAAAAKEDEAA2AAAARAAAAHAAAAChAxAANgAAAC0AAAAjAAAAoQMQADYAAAAuAAAAIgAAAKEDEAA2AAAANAAAAF4AAAChAxAANgAAADEAAAAsAAAAoQMQADYAAAAZAAAAKQAAAKEDEAA2AAAAGwAAAC8AAAChAxAANgAAABAAAAAyAAAAoQMQADYAAABDAAAAlgAAAKEDEAA2AAAAQwAAAJ0AAAChAxAANgAAAEMAAAC9AAAAoQMQADYAAABDAAAAxAAAANgDEABOAAAAbwcAABEAAAAnBBAATwAAAHwEAAAkAAAA5QQQADQAAACwAgAAsQAAAOUEEAA0AAAAwAIAAC0AAADlBBAANAAAALYCAAAvAAAAAQAAABcAAAAMAAAABAAAABgAAAAZAAAAGgAAANQFEABMAAAAmwEAABEAAAAXAAAADAAAAAQAAAAbAAAAHAAAAB0AAABRBRAATAAAABMBAAAuAAAAEAAAAAwAAAAEAAAAHgAAAB8AAAAgAAAAAAAAAAgAAAAEAAAAIQAAACIAAAAjAAAAJAAAACUAAAAQAAAABAAAACYAAAAnAAAAKAAAACkAAAAqAAAAKwAAACwAAABIRhAAPwIQAFgAAACPAAAADQAAAJsuEAAcAAAAFwAAAAIAAADUYBAA6gEQAFQAAADfAAAADQAAAAIAAABrBxAATAAAACYAAAANAAAAAAAAAAgAAAAEAAAALQAAABAAAAAMAAAABAAAAC4AAADUBRAATAAAANwAAAAkAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAC8AAAAvAAAALwAAAAIAAABNCBAANwAAADgAAAAAAAAAAAAAADkAAAAAAAAAAAAAADoAAAAAAAAAOwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAPQAAAAAAAAA5AAAAAAAAAAAAAAA+AAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////AAACAAGAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFwJcHJvZHVjZXJzAQxwcm9jZXNzZWQtYnkDDXdpdC1jb21wb25lbnQHMC4yNTQuMBB3aXQtYmluZGdlbi1ydXN0BjAuNjIuMA13aXQtYmluZGdlbi1jBjAuNjAuMA==", "jrender_runtime_wasip3.core2.wasm": "AGFzbQEAAAABHgVgAn9/AX9gAX8AYAN/f38Bf2AEf39/fwF/YAABfwMPDgABAAIAAAEDAQEBAQQBBAUBcAEMDAYGAX8BQQALB14PATAAAAExAAEBMgACATMAAwE0AAQBNQAFATYABgE3AAcBOAAIATkACQIxMAAKAjExAAsIJGltcG9ydHMBAA0kZ2V0LXRscy1iYXNlAAwNJHNldC10bHMtYmFzZQANCpcBDgsAIAAgAUEAEQAACwkAIABBAREBAAsLACAAIAFBAhEAAAsNACAAIAEgAkEDEQIACwsAIAAgAUEEEQAACwsAIAAgAUEFEQAACwkAIABBBhEBAAsPACAAIAEgAiADQQcRAwALCQAgAEEIEQEACwkAIABBCREBAAsJACAAQQoRAQALCQAgAEELEQEACwQAIwALBgAgACQACwAvCXByb2R1Y2VycwEMcHJvY2Vzc2VkLWJ5AQ13aXQtY29tcG9uZW50BzAuMjU3LjE=", "jrender_runtime_wasip3.core3.wasm": "AGFzbQEAAAABpAEXYAJ/fwF/YAF/AGADf39/AX9gBH9/f38Bf2AAAGAEf31/fwF/YAF/AX9gA319fQF/YAJ/fQBgBn99fX9/fwF/YAJ/fwF9YAN/fX0Bf2AEf31/fwF9YAABf2AFf399fX8Bf2AHf399fX9/fwF/YAR/fX19AX9gBH9/fX0Bf2AFf319fX0Bf2AHf319f39/fwF/YAABfWABfAF/YAZ/f319fX8BfwL+EkAGYWN0dWFsATAAAAZhY3R1YWwBMQABBmFjdHVhbAEyAAAGYWN0dWFsATMAAgZhY3R1YWwBNAAABmFjdHVhbAE1AAAGYWN0dWFsATYAAQZhY3R1YWwBNwADBmFjdHVhbAE4AAEGYWN0dWFsATkAAQZhY3R1YWwCMTAAAQZhY3R1YWwCMTEAAQRtYWluC19pbml0aWFsaXplAAQEbWFpbhBfX3dhc21fdGFza19ob29rAAEEbWFpbidqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjYWR2YW5jZXMABQRtYWluMWNhYmlfcG9zdF9qcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjYWR2YW5jZXMAAQRtYWluImpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNidWYAAARtYWluLGNhYmlfcG9zdF9qcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjYnVmAAEEbWFpbiZqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjYnVmLWxlbgAABG1haW4kanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2NsZWFuAAEEbWFpbiZqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjY29tcGFjdAAGBG1haW4lanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2NyZWF0ZQAHBG1haW4tanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2RyYWctdGhyZXNob2xkAAgEbWFpbitqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjZXZlbnRzLWNsZWFyAAEEbWFpbiJqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjZml0AAkEbWFpbiNqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjZm9udAAABG1haW4ranJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2ZvbnQtbWV0cmljcwAKBG1haW4janJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2ZyZWUAAQRtYWluJ2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNnbHlwaC1jcAAABG1haW4oanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2hhcy1nbHlwaAAABG1haW4ianJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2hpdAALBG1haW4ianJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2tleQACBG1haW4janJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI2xvYWQAAgRtYWluJmpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNtZWFzdXJlAAwEbWFpbihqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjbWVtLXBhZ2VzAA0EbWFpbilqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjbm9kZS1mbGFncwAABG1haW4kanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3BhdGNoAAIEbWFpbiZqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjcG9pbnRlcgAOBG1haW4nanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3BvaW50ZXIyAA8EbWFpbiVqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjcmVzaXplABAEbWFpbiNqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjcmljaAAABG1haW4tY2FiaV9wb3N0X2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNyaWNoAAEEbWFpbipqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjc2NlbmUtZmxhZ3MABgRtYWluJWpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNzY3JvbGwAEQRtYWluKGpyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNzY3JvbGwtYXQACwRtYWluJ2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCNzY3JvbGwteAAKBG1haW4nanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3Njcm9sbC15AAoEbWFpbiRqcmVuZGVyOnJ1bnRpbWUvZHJhd2xpc3RAMC4xLjAjd2hlZWwAEgRtYWluI2pyZW5kZXI6cnVudGltZS9kcmF3bGlzdEAwLjEuMCN3cmFwABMEbWFpbi1jYWJpX3Bvc3RfanJlbmRlcjpydW50aW1lL2RyYXdsaXN0QDAuMS4wI3dyYXAAAQRtYWluJGpyZW5kZXI6cnVudGltZS9ydW50aW1lQDAuMS4wI2FzcGVjdAAUBG1haW4hanJlbmRlcjpydW50aW1lL3J1bnRpbWVAMC4xLjAjYnVmAAYEbWFpbitjYWJpX3Bvc3RfanJlbmRlcjpydW50aW1lL3J1bnRpbWVAMC4xLjAjYnVmAAEEbWFpbiVqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNidWYtbGVuAAYEbWFpbiRqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNjbGlja3MADQRtYWluI2pyZW5kZXI6cnVudGltZS9ydW50aW1lQDAuMS4wI2ZyYW1lABUEbWFpbiJqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNsb2FkABYEbWFpbiVqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNwb2ludGVyAAsEbWFpbiVqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNyZWR1Y2VkAAYEbWFpbiRqcmVuZGVyOnJ1bnRpbWUvcnVudGltZUAwLjEuMCNyZXNpemUABwRtYWluImpyZW5kZXI6cnVudGltZS9ydW50aW1lQDAuMS4wI3NlZWsAFQRtYWluJWpyZW5kZXI6cnVudGltZS9ydW50aW1lQDAuMS4wI3Zpc2libGUABgRtYWluDGNhYmlfcmVhbGxvYwADBHNoaW0IJGltcG9ydHMBcAEMDAMzMgUBAAEAAQYHCAEJAAoBAAALAgIMDQACDg8QAAEGEQsKChITARQGAQYNFRYLBgcVBgMEB7ADMQVob29rMAA/BWhvb2sxAEAFaG9vazIAQQVob29rMwBCBWhvb2s0AEMFaG9vazUARAVob29rNgBFBWhvb2s3AEYFaG9vazgARwVob29rOQBIBmhvb2sxMABJBmhvb2sxMQBKBmhvb2sxMgBLBmhvb2sxMwBMBmhvb2sxNABNBmhvb2sxNQBOBmhvb2sxNgBPBmhvb2sxNwBQBmhvb2sxOABRBmhvb2sxOQBSBmhvb2syMABTBmhvb2syMQBUBmhvb2syMgBVBmhvb2syMwBWBmhvb2syNABXBmhvb2syNQBYBmhvb2syNgBZBmhvb2syNwBaBmhvb2syOABbBmhvb2syOQBcBmhvb2szMABdBmhvb2szMQBeBmhvb2szMgBfBmhvb2szMwBgBmhvb2szNABhBmhvb2szNQBiBmhvb2szNgBjBmhvb2szNwBkBmhvb2szOABlBmhvb2szOQBmBmhvb2s0MABnBmhvb2s0MQBoBmhvb2s0MgBpBmhvb2s0MwBqBmhvb2s0NABrBmhvb2s0NQBsBmhvb2s0NgBtBmhvb2s0NwBuBmhvb2s0OABvCAFwCRIBAEEACwwAAQIDBAUGbwgJCgsK9wYyFABBABANIAAgASACIAMQDkEBEA0LDgBBChANIAAQD0ELEA0LEABBABANIAAgARAQQQEQDQsOAEEKEA0gABARQQsQDQsQAEEAEA0gACABEBJBARANCw4AQQAQDSAAEBNBARANCw4AQQAQDSAAEBRBARANCxIAQQAQDSAAIAEgAhAVQQEQDQsQAEEAEA0gACABEBZBARANCw4AQQAQDSAAEBdBARANCxgAQQAQDSAAIAEgAiADIAQgBRAYQQEQDQsQAEEAEA0gACABEBlBARANCxAAQQAQDSAAIAEQGkEBEA0LDgBBABANIAAQG0EBEA0LEABBABANIAAgARAcQQEQDQsQAEEAEA0gACABEB1BARANCxIAQQAQDSAAIAEgAhAeQQEQDQsSAEEAEA0gACABIAIQH0EBEA0LEgBBABANIAAgASACECBBARANCxQAQQAQDSAAIAEgAiADECFBARANCwwAQQAQDRAiQQEQDQsQAEEAEA0gACABECNBARANCxIAQQAQDSAAIAEgAhAkQQEQDQsWAEEAEA0gACABIAIgAyAEECVBARANCxoAQQAQDSAAIAEgAiADIAQgBSAGECZBARANCxQAQQAQDSAAIAEgAiADECdBARANCxAAQQAQDSAAIAEQKEEBEA0LDgBBChANIAAQKUELEA0LDgBBABANIAAQKkEBEA0LFABBABANIAAgASACIAMQK0EBEA0LEgBBABANIAAgASACECxBARANCxAAQQAQDSAAIAEQLUEBEA0LEABBABANIAAgARAuQQEQDQsWAEEAEA0gACABIAIgAyAEEC9BARANCxoAQQAQDSAAIAEgAiADIAQgBSAGEDBBARANCw4AQQoQDSAAEDFBCxANCwwAQQAQDRAyQQEQDQsOAEEAEA0gABAzQQEQDQsOAEEKEA0gABA0QQsQDQsOAEEAEA0gABA1QQEQDQsMAEEAEA0QNkEBEA0LDgBBABANIAAQN0EBEA0LGABBABANIAAgASACIAMgBCAFEDhBARANCxIAQQAQDSAAIAEgAhA5QQEQDQsOAEEAEA0gABA6QQEQDQsSAEEAEA0gACABIAIQO0EBEA0LDgBBABANIAAQPEEBEA0LDgBBABANIAAQPUEBEA0LFABBDBANIAAgASACIAMQPkENEA0LDABBBhANEAxBBxANCwAvCXByb2R1Y2VycwEMcHJvY2Vzc2VkLWJ5AQ13aXQtY29tcG9uZW50BzAuMjU3LjE=" };

// browser_entry.mjs
var decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function loadComponent() {
  if (typeof WebAssembly.Suspending !== "function" || typeof WebAssembly.promising !== "function") throw Error("HOST_JSPI_MISSING: requires WebAssembly.Suspending/promising; no fallback");
  const imports = {};
  for (const [k, v] of Object.entries(cli_exports)) {
    const kebab = k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
    imports["wasi:cli/" + kebab] = v;
  }
  imports["wasi:clocks/monotonic-clock"] = monotonic_clock_default;
  imports["wasi:clocks/system-clock"] = system_clock_default;
  return await instantiate(async (name) => {
    if (!(name in browser_modules_default)) throw Error("CORE_MODULE_MISSING:" + name);
    return WebAssembly.compile(decode(browser_modules_default[name]));
  }, imports);
}

// artist_encoder.mjs
var NF = { HIT: 1, HIDDEN: 2, MOVE: 4, XF: 8, DRAG: 16 };
var RS = { BOLD: 1, ITALIC: 2, UNDERLINE: 4, STRIKE: 8, CHIP: 16 };
var rgba = (r, g, b, a = 255) => (r & 255 | (g & 255) << 8 | (b & 255) << 16 | (a & 255) << 24) >>> 0;
var Words = class {
  constructor(magic) {
    this.u = new Uint32Array(256);
    this.f = new Float32Array(this.u.buffer);
    this.n = 0;
    this.w(magic);
    this.w(1);
  }
  grow(k) {
    if (this.n + k <= this.u.length) return;
    let m = this.u.length * 2;
    while (m < this.n + k) m *= 2;
    const u = new Uint32Array(m);
    u.set(this.u);
    this.u = u;
    this.f = new Float32Array(u.buffer);
  }
  w(v) {
    this.grow(1);
    this.u[this.n++] = v >>> 0;
    return this;
  }
  fl(v) {
    this.grow(1);
    this.f[this.n++] = v;
    return this;
  }
  op(code, n) {
    this.w(code << 24 | n);
    return this;
  }
  bytes() {
    return new Uint8Array(this.u.buffer, 0, this.n * 4).slice();
  }
};
var MAGIC_DL = 1279545930;
var MAGIC_P = 1346654794;
var Items = (B) => class extends B {
  rect(x, y, w, h, c) {
    return this.op(2, 5).fl(x).fl(y).fl(w).fl(h).w(c);
  }
  rrect(x, y, w, h, r, c) {
    return this.op(3, 6).fl(x).fl(y).fl(w).fl(h).fl(r).w(c);
  }
  border(x, y, w, h, r, bw, c) {
    return this.op(6, 7).fl(x).fl(y).fl(w).fl(h).fl(r).fl(bw).w(c);
  }
  // cmds: [['M',x,y],['L',x,y],['Q',cx,cy,x,y],['C',c1x,c1y,c2x,c2y,x,y],['Z']]; evenodd: true for the even-odd rule (else nonzero)
  path(cmds, c, evenodd = false) {
    const V = { M: 0, L: 1, Q: 2, C: 3, Z: 4 };
    let n = 2;
    for (const k of cmds) n += k.length;
    this.op(4, n).w(evenodd ? 1 : 0).w(c);
    for (const k of cmds) {
      this.w(V[k[0]]);
      for (let i = 1; i < k.length; i++) this.fl(k[i]);
    }
    return this;
  }
  // text run: x, baseline y, px size, colour, font id; opts { maxw, align: 0 left | 1 center | 2 right, ellipsis }
  text(x, y, size, c, font, str, o = {}) {
    const cp = [];
    for (const ch of String(str)) cp.push(ch.codePointAt(0));
    this.op(5, 9 + cp.length).fl(x).fl(y).fl(size).w(c).w(font).fl(o.maxw || 0).w(o.align || 0).w(o.ellipsis ? 1 : 0).w(cp.length);
    for (const v of cp) this.w(v);
    return this;
  }
  // wrapped text box: greedy word wrap in wasm within maxw; opts { align, ellipsis (on the last line), lineHeight (0 = 1.25 x size),
  // maxLines (0 = no limit) }. Newline is a hard break; overlong words break by character. y is the first baseline.
  textBox(x, y, size, c, font, str, maxw, o = {}) {
    const cp = [];
    for (const ch of String(str)) cp.push(ch.codePointAt(0));
    this.op(8, 11 + cp.length).fl(x).fl(y).fl(size).w(c).w(font).fl(maxw).w(o.align || 0).w(o.ellipsis ? 1 : 0).fl(o.lineHeight || 0).w(o.maxLines || 0).w(cp.length);
    for (const v of cp) this.w(v);
    return this;
  }
  // mixed-style wrapped text: runs [{ text, font, size, color, bold, italic, underline, strike, bg, pad, radius, hit }], y = top of the
  // first line. opts { maxWidth, align: 0|1|2 or 'left'|'center'|'right', ellipsis, lineHeight (FACTOR default 1.25, NOT px; >4 treated as absolute px / max-run-size), maxLines,
  // font, size, color (run defaults), boldFont (font used by bold runs; without it bold is a synthetic embolden in wasm) }.
  // A run with hit: id gets its own hit region per line piece (events carry that id).
  richText(x, y, runs, o = {}) {
    const p = richWords(x, y, runs, o);
    this.op(9, p.length);
    for (const v of p) v[0] ? this.fl(v[1]) : this.w(v[1]);
    return this;
  }
  // explicit hit rect (node content space). A HIT item also sets the node's HIT flag.
  hit(x, y, w, h) {
    return this.op(7, 4).fl(x).fl(y).fl(w).fl(h);
  }
};
var ALIGN = { left: 0, center: 1, right: 2 };
function richLineHeight(runs, o) {
  let lh = o.lineHeight || 0;
  if (!(lh > 0)) return 0;
  if (lh <= 4) return lh;
  let mx = 0;
  for (const r of runs) {
    const sz = r.size ?? o.size ?? 0;
    if (sz > mx) mx = sz;
  }
  if (!(mx > 0)) mx = o.size || 16;
  return lh / mx;
}
function richWords(x, y, runs, o) {
  const W = [[1, x], [1, y], [1, o.maxWidth || o.maxw || 0], [0, typeof o.align === "string" ? ALIGN[o.align] || 0 : o.align || 0], [0, o.ellipsis ? 1 : 0], [1, richLineHeight(runs, o)], [0, o.maxLines || 0], [0, runs.length]];
  for (const r of runs) {
    const cp = [];
    for (const ch of String(r.text ?? "")) cp.push(ch.codePointAt(0));
    let font = r.font ?? o.font ?? 0, st = 0;
    if (r.bold) {
      const bf = r.boldFont ?? o.boldFont;
      if (bf != null && r.font == null) font = bf;
      else st |= RS.BOLD;
    }
    if (r.italic) st |= RS.ITALIC;
    if (r.underline) st |= RS.UNDERLINE;
    if (r.strike) st |= RS.STRIKE;
    if (r.bg != null) st |= RS.CHIP;
    W.push([0, font], [1, r.size ?? o.size ?? 16], [0, r.color ?? o.color ?? rgba(0, 0, 0)], [0, st], [0, r.bg ?? 0], [1, r.pad ?? (r.bg != null ? 3 : 0)], [1, r.radius ?? 0], [0, r.hit || 0], [0, cp.length]);
    for (const v of cp) W.push([0, v]);
  }
  return W;
}
var Struct = (B) => class extends Items(B) {
  // node: id (u32, 0 = anonymous, not patchable), flags NF.*, optional affine [a b c d e f]
  node(id2, flags = 0, xf = null) {
    if (xf) {
      this.op(1, 8).w(id2).w(flags | NF.XF);
      for (const v of xf) this.fl(v);
    } else this.op(1, 2).w(id2).w(flags & ~NF.XF);
    return this;
  }
  // clip / scroll group: rect in the parent's content space, content size for scrolling; children until end()
  group(id2, flags, x, y, w, h, cw = w, ch = h) {
    return this.op(16, 8).w(id2).w(flags).fl(x).fl(y).fl(w).fl(h).fl(cw).fl(ch);
  }
  end() {
    return this.op(17, 0);
  }
};
var DL = class extends Struct(Words) {
  constructor() {
    super(MAGIC_DL);
  }
};
var Patch = class extends Struct(Words) {
  constructor() {
    super(MAGIC_P);
  }
  remove(id2) {
    return this.op(32, 1).w(id2);
  }
  insert(before, fn) {
    this.op(33, 1).w(before);
    fn(this);
    return this.op(47, 0);
  }
  // before = 0: append at the root
  append(gid, fn) {
    this.op(34, 1).w(gid);
    fn(this);
    return this.op(47, 0);
  }
  // replace a node's items (and hit rect: none unless fn adds hit()). With flags given (REPLACE_F) the node flags are set too.
  replace(id2, fn, flags) {
    if (flags === void 0) this.op(35, 1).w(id2);
    else this.op(41, 2).w(id2).w(flags & ~NF.XF);
    fn(this);
    return this.op(47, 0);
  }
  // recolour one item of a node (item index in the node's item order, hit() not counted); in place, no re-tessellation
  colorItem(id2, index, c) {
    return this.op(42, 3).w(id2).w(index).w(c);
  }
  xform(id2, m) {
    this.op(36, 7).w(id2);
    for (const v of m) this.fl(v);
    return this;
  }
  scroll(gid, x, y) {
    return this.op(37, 3).w(gid).fl(x).fl(y);
  }
  flags(id2, f) {
    return this.op(38, 2).w(id2).w(f);
  }
  color(id2, c) {
    return this.op(39, 2).w(id2).w(c);
  }
  grect(gid, x, y, w, h, cw = w, ch = h) {
    return this.op(40, 7).w(gid).fl(x).fl(y).fl(w).fl(h).fl(cw).fl(ch);
  }
};
var SEG = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
var RING_COL = { 0: 0, 1: rgba(142, 176, 255), 2: rgba(217, 197, 141, 204), 3: rgba(255, 184, 107) };

// browser_font.json
var browser_font_default = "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";

// browser_render.mjs
var log = document.querySelector("pre");
var canvas = document.querySelector("canvas");
var counters = {};
var count = (n) => counters[n] = (counters[n] || 0) + 1;
try {
  const c = await loadComponent(), dl = c.drawlist;
  const call = async (n, ...a) => {
    count(n);
    return await dl[n](...a);
  };
  const f = await call("font", Uint8Array.from(atob(browser_font_default), (c2) => c2.charCodeAt(0)));
  const h = await call("create", 640, 300, 1);
  const packet = new DL().node(1, NF.HIT).rrect(20, 20, 600, 100, 12, rgba(30, 100, 200)).hit(20, 20, 600, 100).node(2, 0).text(40, 80, 28, rgba(255, 255, 255), f, "Actual WASI 0.3 component");
  if (await call("load", h, packet.bytes()) !== 0) throw Error("DL_LOAD_REJECTED");
  if (!navigator.gpu) throw Error("HOST_WEBGPU_MISSING: no fallback");
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw Error("HOST_WEBGPU_ADAPTER_MISSING");
  const device = await adapter.requestDevice(), format = navigator.gpu.getPreferredCanvasFormat();
  const ctx = canvas.getContext("webgpu");
  if (!ctx) throw Error("HOST_CANVAS_WEBGPU_MISSING");
  ctx.configure({ device, format, alphaMode: "opaque" });
  const module = device.createShaderModule({ code: new TextDecoder().decode(await call("buf", 0, 6)) });
  const V = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: V, buffer: {} }, { binding: 1, visibility: V, buffer: { type: "read-only-storage" } }] });
  const blend = { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" };
  const pipeline = await device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [bgl] }), primitive: { cullMode: "none" }, vertex: { module, entryPoint: "vs", buffers: [{ arrayStride: 16, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }, { shaderLocation: 1, offset: 8, format: "unorm8x4" }, { shaderLocation: 2, offset: 12, format: "uint32" }] }] }, fragment: { module, entryPoint: "fs", targets: [{ format, blend: { color: blend, alpha: blend } }] } });
  async function render() {
    const buffers = [];
    for (const [k, usage] of [[0, GPUBufferUsage.VERTEX], [1, GPUBufferUsage.STORAGE], [2, GPUBufferUsage.UNIFORM]]) {
      const bytes = await call("buf", h, k);
      const b = device.createBuffer({ size: Math.max(32, bytes.length + 3 & ~3), usage: usage | GPUBufferUsage.COPY_DST });
      if (bytes.length) device.queue.writeBuffer(b, 0, bytes);
      buffers.push(b);
    }
    const group = device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: buffers[2] } }, { binding: 1, resource: { buffer: buffers[1] } }] });
    const ranges = new Uint32Array((await call("buf", h, 3)).slice().buffer);
    const encoder = device.createCommandEncoder(), pass = encoder.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: [1, 1, 1, 1] }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.setVertexBuffer(0, buffers[0]);
    for (let i = 0; i < ranges.length; i += 2) pass.draw(ranges[i + 1], 1, ranges[i], 0);
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    for (const b of buffers) b.destroy();
    await call("clean", h);
    window.componentEvidence = { wasi: "0.3", host: "actual preview3-shim browser / JSPI", counters: { ...counters }, drawCalls: ranges.length / 2 };
    log.textContent = JSON.stringify(window.componentEvidence, null, 2);
  }
  await render();
  let busy = false;
  canvas.addEventListener("pointerdown", async (e) => {
    if (busy) return;
    busy = true;
    try {
      const r = canvas.getBoundingClientRect(), id2 = await call("hit", h, (e.clientX - r.left) * 640 / r.width, (e.clientY - r.top) * 300 / r.height);
      if (id2 === 1) {
        await call("patch", h, new Patch().color(1, rgba(200, 60, 30)).bytes());
        await render();
      }
    } catch (err) {
      log.textContent = "COMPONENT_ERROR: " + err.stack;
    } finally {
      busy = false;
    }
  });
} catch (err) {
  log.textContent = "COMPONENT_ERROR: " + err.stack;
  window.componentError = String(err);
}
