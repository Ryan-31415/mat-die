var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// <stdin>
var stdin_exports = {};
__export(stdin_exports, {
  AI_ATTACK_MODES: () => AI_ATTACK_MODES,
  AI_DT: () => AI_DT,
  AI_ESTIMATION_LABELS: () => AI_ESTIMATION_LABELS,
  AI_FORECAST_LABELS: () => AI_FORECAST_LABELS,
  AI_HIDDEN_MODES: () => AI_HIDDEN_MODES,
  AI_INFO_LABELS: () => AI_INFO_LABELS,
  AI_INPUT_LABELS: () => AI_INPUT_LABELS,
  AI_INTERNAL_MODES: () => AI_INTERNAL_MODES,
  AI_LEGACY_STORAGE_KEY: () => AI_LEGACY_STORAGE_KEY,
  AI_PRESETS: () => AI_PRESETS,
  AI_PRESET_COLORS: () => AI_PRESET_COLORS,
  AI_PRESET_IDS: () => AI_PRESET_IDS,
  AI_PRESET_LABELS: () => AI_PRESET_LABELS,
  AI_STEPS: () => AI_STEPS,
  AI_STORAGE_KEY: () => AI_STORAGE_KEY,
  AI_TRAIT_LABELS: () => AI_TRAIT_LABELS,
  ARENA: () => ARENA,
  BAT_RETURN_FRACTION: () => BAT_RETURN_FRACTION,
  CHARACTERS: () => CHARACTERS,
  DEFAULT_PROJECTILE_LIFETIME_MS: () => DEFAULT_PROJECTILE_LIFETIME_MS,
  DEFAULT_SETTINGS: () => DEFAULT_SETTINGS,
  FLOOR_Y: () => FLOOR_Y,
  HOMING_ROCKET_SPEED: () => HOMING_ROCKET_SPEED,
  HUNTER_BULLET_LIFETIME_MS: () => HUNTER_BULLET_LIFETIME_MS,
  LIGHTNING_RADIUS: () => LIGHTNING_RADIUS,
  LIGHTNING_WARNING_MS: () => LIGHTNING_WARNING_MS,
  MAPS: () => MAPS,
  NAPALM_DURATION_MS: () => NAPALM_DURATION_MS,
  NAPALM_POOL_DURATION_MS: () => NAPALM_POOL_DURATION_MS,
  NEUTRAL_AI_TRAITS: () => NEUTRAL_AI_TRAITS,
  NINJA_DASH_DISTANCE: () => NINJA_DASH_DISTANCE,
  NINJA_PARRY_MS: () => NINJA_PARRY_MS,
  PLAYER_SIZE: () => PLAYER_SIZE,
  POOL_SIZE: () => POOL_SIZE,
  ROCKET_ACCELERATION_MS: () => ROCKET_ACCELERATION_MS,
  ROCKET_EXPLOSION_RADIUS: () => ROCKET_EXPLOSION_RADIUS,
  ROCKET_HEIGHT: () => ROCKET_HEIGHT,
  ROCKET_MAX_SPEED_FACTOR: () => ROCKET_MAX_SPEED_FACTOR,
  ROCKET_SPEED: () => ROCKET_SPEED,
  ROCKET_TURN_RATE: () => ROCKET_TURN_RATE,
  ROCKET_WIDTH: () => ROCKET_WIDTH,
  VINE_FADE_MS: () => VINE_FADE_MS,
  activeVine: () => activeVine,
  advanceProjectile: () => advanceProjectile,
  basicMeleeGeometry: () => basicMeleeGeometry,
  basicProjectileLaunches: () => basicProjectileLaunches,
  changeAIParameters: () => changeAIParameters,
  checkProjectileCollision: () => checkProjectileCollision,
  clampPlayerX: () => clampPlayerX,
  cloneAIParameters: () => cloneAIParameters,
  coilExplosionGeometry: () => coilExplosionGeometry,
  coilExposure: () => coilExposure,
  cpuScene: () => cpuScene,
  createAISettings: () => createAISettings,
  createAttackHitbox: () => createAttackHitbox,
  createDifficultyRuntime: () => createDifficultyRuntime,
  createDifficultySession: () => createDifficultySession,
  createExplosionEffect: () => createExplosionEffect,
  createHazardZone: () => createHazardZone,
  createInitialPlayer: () => createInitialPlayer,
  createOpponentModel: () => createOpponentModel,
  createPerceptionMemory: () => createPerceptionMemory,
  createProjectile: () => createProjectile,
  decideAI: () => decideAI,
  directShotOutcome: () => directShotOutcome,
  emptyAIKeys: () => emptyAIKeys,
  fallStep: () => fallStep,
  findMeleeCoilContact: () => findMeleeCoilContact,
  findProjectileCoilContact: () => findProjectileCoilContact,
  fireRingOverlapsPlayer: () => fireRingOverlapsPlayer,
  getProjectileCollisionTime: () => getProjectileCollisionTime,
  hazardProperties: () => hazardProperties,
  hunterNetLaunch: () => hunterNetLaunch,
  hunterScatter: () => hunterScatter,
  hunterSpacing: () => hunterSpacing,
  isRocket: () => isRocket,
  loadAISettings: () => loadAISettings,
  observeOpponent: () => observeOpponent,
  overlapsPlayer: () => overlapsPlayer,
  perceiveWorld: () => perceiveWorld,
  platformCollision: () => platformCollision,
  playerMoveSpeed: () => playerMoveSpeed,
  playerOverlapsRect: () => playerOverlapsRect,
  predictOpponent: () => predictOpponent,
  prepareAIFrame: () => prepareAIFrame,
  projectileImpactZone: () => projectileImpactZone,
  projectilePierces: () => projectilePierces,
  projectileProperties: () => projectileProperties,
  reaperContactGeometry: () => reaperContactGeometry,
  resetObservation: () => resetObservation,
  resolveTraits: () => resolveTraits,
  rocketeerShot: () => rocketeerShot,
  rootedCoilRescue: () => rootedCoilRescue,
  sandstormImpulse: () => sandstormImpulse,
  saveAISettings: () => saveAISettings,
  scientistOrbLaunch: () => scientistOrbLaunch,
  selectAIPreset: () => selectAIPreset,
  shieldFacesX: () => shieldFacesX,
  singleCoilSurvivalContext: () => singleCoilSurvivalContext,
  stepCoilMotion: () => stepCoilMotion,
  stepDifficulty: () => stepDifficulty,
  stepPlayerCrowdControl: () => stepPlayerCrowdControl,
  stepPlayerForces: () => stepPlayerForces,
  stepPlayerMobilityBuffs: () => stepPlayerMobilityBuffs,
  stepPlayerMovement: () => stepPlayerMovement,
  stepPlayerSlowAndRoot: () => stepPlayerSlowAndRoot,
  stepProjectileMotion: () => stepProjectileMotion,
  useGameEngine: () => useGameEngine
});
module.exports = __toCommonJS(stdin_exports);

// node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  util2.assertNever = assertNever;
  util2.arrayToEnum = (items) => {
    const obj = {};
    for (const item of items) {
      obj[item] = item;
    }
    return obj;
  };
  util2.getValidEnumValues = (obj) => {
    const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
    const filtered = {};
    for (const k of validKeys) {
      filtered[k] = obj[k];
    }
    return util2.objectValues(filtered);
  };
  util2.objectValues = (obj) => {
    return util2.objectKeys(obj).map(function(e) {
      return obj[e];
    });
  };
  util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
    const keys = [];
    for (const key in object) {
      if (Object.prototype.hasOwnProperty.call(object, key)) {
        keys.push(key);
      }
    }
    return keys;
  };
  util2.find = (arr, checker) => {
    for (const item of arr) {
      if (checker(item))
        return item;
    }
    return void 0;
  };
  util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
  }
  util2.joinValues = joinValues;
  util2.jsonStringifyReplacer = (_, value) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    return value;
  };
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => {
    return {
      ...first,
      ...second
      // second overwrites first
    };
  };
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]);
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      if (Array.isArray(data)) {
        return ZodParsedType.array;
      }
      if (data === null) {
        return ZodParsedType.null;
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return ZodParsedType.promise;
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return ZodParsedType.map;
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return ZodParsedType.set;
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return ZodParsedType.date;
      }
      return ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
};

// node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]);
var quotelessJson = (obj) => {
  const json = JSON.stringify(obj, null, 2);
  return json.replace(/"([^"]+)":/g, "$1:");
};
var ZodError = class _ZodError extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super();
    this.issues = [];
    this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    };
    this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    const actualProto = new.target.prototype;
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(this, actualProto);
    } else {
      this.__proto__ = actualProto;
    }
    this.name = "ZodError";
    this.issues = issues;
  }
  format(_mapper) {
    const mapper = _mapper || function(issue) {
      return issue.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = (error) => {
      for (const issue of error.issues) {
        if (issue.code === "invalid_union") {
          issue.unionErrors.map(processError);
        } else if (issue.code === "invalid_return_type") {
          processError(issue.returnTypeError);
        } else if (issue.code === "invalid_arguments") {
          processError(issue.argumentsError);
        } else if (issue.path.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue.path.length) {
            const el = issue.path[i];
            const terminal = i === issue.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    };
    processError(this);
    return fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof _ZodError)) {
      throw new Error(`Not a ZodError: ${value}`);
    }
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of this.issues) {
      if (sub.path.length > 0) {
        const firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [];
        fieldErrors[firstEl].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
ZodError.create = (issues) => {
  const error = new ZodError(issues);
  return error;
};

// node_modules/zod/v3/locales/en.js
var errorMap = (issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === ZodParsedType.undefined) {
        message = "Required";
      } else {
        message = `Expected ${issue.expected}, received ${issue.received}`;
      }
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = `Invalid function arguments`;
      break;
    case ZodIssueCode.invalid_return_type:
      message = `Invalid function return type`;
      break;
    case ZodIssueCode.invalid_date:
      message = `Invalid date`;
      break;
    case ZodIssueCode.invalid_string:
      if (typeof issue.validation === "object") {
        if ("includes" in issue.validation) {
          message = `Invalid input: must include "${issue.validation.includes}"`;
          if (typeof issue.validation.position === "number") {
            message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
          }
        } else if ("startsWith" in issue.validation) {
          message = `Invalid input: must start with "${issue.validation.startsWith}"`;
        } else if ("endsWith" in issue.validation) {
          message = `Invalid input: must end with "${issue.validation.endsWith}"`;
        } else {
          util.assertNever(issue.validation);
        }
      } else if (issue.validation !== "regex") {
        message = `Invalid ${issue.validation}`;
      } else {
        message = "Invalid";
      }
      break;
    case ZodIssueCode.too_small:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "bigint")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "bigint")
        message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = `Intersection results could not be merged`;
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError;
      util.assertNever(issue);
  }
  return { message };
};
var en_default = errorMap;

// node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
function getErrorMap() {
  return overrideErrorMap;
}

// node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = (params) => {
  const { data, path, errorMaps, issueData } = params;
  const fullPath = [...path, ...issueData.path || []];
  const fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0) {
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  }
  let errorMessage = "";
  const maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (const map of maps) {
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  }
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
};
var EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  const overrideMap = getErrorMap();
  const issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
var ParseStatus = class _ParseStatus {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    if (this.value === "valid")
      this.value = "dirty";
  }
  abort() {
    if (this.value !== "aborted")
      this.value = "aborted";
  }
  static mergeArray(status, results) {
    const arrayValue = [];
    for (const s of results) {
      if (s.status === "aborted")
        return INVALID;
      if (s.status === "dirty")
        status.dirty();
      arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    const syncPairs = [];
    for (const pair of pairs) {
      const key = await pair.key;
      const value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return _ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    const finalObject = {};
    for (const pair of pairs) {
      const { key, value } = pair;
      if (key.status === "aborted")
        return INVALID;
      if (value.status === "aborted")
        return INVALID;
      if (key.status === "dirty")
        status.dirty();
      if (value.status === "dirty")
        status.dirty();
      if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
        finalObject[key.value] = value.value;
      }
    }
    return { status: status.value, value: finalObject };
  }
};
var INVALID = Object.freeze({
  status: "aborted"
});
var DIRTY = (value) => ({ status: "dirty", value });
var OK = (value) => ({ status: "valid", value });
var isAborted = (x) => x.status === "aborted";
var isDirty = (x) => x.status === "dirty";
var isValid = (x) => x.status === "valid";
var isAsync = (x) => typeof Promise !== "undefined" && x instanceof Promise;

// node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
  errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path, key) {
    this._cachedPath = [];
    this.parent = parent;
    this.data = value;
    this._path = path;
    this._key = key;
  }
  get path() {
    if (!this._cachedPath.length) {
      if (Array.isArray(this._key)) {
        this._cachedPath.push(...this._path, ...this._key);
      } else {
        this._cachedPath.push(...this._path, this._key);
      }
    }
    return this._cachedPath;
  }
};
var handleResult = (ctx, result) => {
  if (isValid(result)) {
    return { success: true, data: result.value };
  } else {
    if (!ctx.common.issues.length) {
      throw new Error("Validation failed but no issues detected.");
    }
    return {
      success: false,
      get error() {
        if (this._error)
          return this._error;
        const error = new ZodError(ctx.common.issues);
        this._error = error;
        return this._error;
      }
    };
  }
};
function processCreateParams(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = (iss, ctx) => {
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message ?? ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: message ?? required_error ?? ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: message ?? invalid_type_error ?? ctx.defaultError };
  };
  return { errorMap: customMap, description };
}
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    const result = this._parse(input);
    if (isAsync(result)) {
      throw new Error("Synchronous parse encountered promise.");
    }
    return result;
  }
  _parseAsync(input) {
    const result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    const result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    const ctx = {
      common: {
        issues: [],
        async: params?.async ?? false,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    const ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async) {
      try {
        const result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        if (err?.message?.toLowerCase()?.includes("encountered")) {
          this["~standard"].async = true;
        }
        ctx.common = {
          issues: [],
          async: true
        };
      }
    }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    const result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    const ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: true
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
    const result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    const getIssueProperties = (val) => {
      if (typeof message === "string" || typeof message === "undefined") {
        return { message };
      } else if (typeof message === "function") {
        return message(val);
      } else {
        return message;
      }
    };
    return this._refinement((val, ctx) => {
      const result = check(val);
      const setError = () => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      });
      if (typeof Promise !== "undefined" && result instanceof Promise) {
        return result.then((data) => {
          if (!data) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      if (!result) {
        setError();
        return false;
      } else {
        return true;
      }
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => {
      if (!check(val)) {
        ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
        return false;
      } else {
        return true;
      }
    });
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync;
    this._def = def;
    this.parse = this.parse.bind(this);
    this.safeParse = this.safeParse.bind(this);
    this.parseAsync = this.parseAsync.bind(this);
    this.safeParseAsync = this.safeParseAsync.bind(this);
    this.spa = this.spa.bind(this);
    this.refine = this.refine.bind(this);
    this.refinement = this.refinement.bind(this);
    this.superRefine = this.superRefine.bind(this);
    this.optional = this.optional.bind(this);
    this.nullable = this.nullable.bind(this);
    this.nullish = this.nullish.bind(this);
    this.array = this.array.bind(this);
    this.promise = this.promise.bind(this);
    this.or = this.or.bind(this);
    this.and = this.and.bind(this);
    this.transform = this.transform.bind(this);
    this.brand = this.brand.bind(this);
    this.default = this.default.bind(this);
    this.catch = this.catch.bind(this);
    this.describe = this.describe.bind(this);
    this.pipe = this.pipe.bind(this);
    this.readonly = this.readonly.bind(this);
    this.isNullable = this.isNullable.bind(this);
    this.isOptional = this.isOptional.bind(this);
    this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    const defaultValueFunc = typeof def === "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    const catchValueFunc = typeof def === "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    const This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
};
var cuidRegex = /^c[^\s-]{8,}$/i;
var cuid2Regex = /^[0-9a-z]+$/;
var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
var nanoidRegex = /^[a-z0-9_-]{21}$/i;
var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
var emojiRegex;
var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
var dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }
  const secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
  const opts = [];
  opts.push(args.local ? `Z?` : `Z`);
  if (args.offset)
    opts.push(`([+-]\\d{2}:?\\d{2})`);
  regex = `${regex}(${opts.join("|")})`;
  return new RegExp(`^${regex}$`);
}
function isValidIP(ip, version) {
  if ((version === "v4" || !version) && ipv4Regex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6Regex.test(ip)) {
    return true;
  }
  return false;
}
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return false;
  try {
    const [header] = jwt.split(".");
    if (!header)
      return false;
    const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
    const decoded = JSON.parse(atob(base64));
    if (typeof decoded !== "object" || decoded === null)
      return false;
    if ("typ" in decoded && decoded?.typ !== "JWT")
      return false;
    if (!decoded.alg)
      return false;
    if (alg && decoded.alg !== alg)
      return false;
    return true;
  } catch {
    return false;
  }
}
function isValidCidr(ip, version) {
  if ((version === "v4" || !version) && ipv4CidrRegex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6CidrRegex.test(ip)) {
    return true;
  }
  return false;
}
var ZodString = class _ZodString extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = String(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.string) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.length < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.length > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "length") {
        const tooBig = input.data.length > check.value;
        const tooSmall = input.data.length < check.value;
        if (tooBig || tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          if (tooBig) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_big,
              maximum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          } else if (tooSmall) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_small,
              minimum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          }
          status.dirty();
        }
      } else if (check.kind === "email") {
        if (!emailRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "email",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "emoji") {
        if (!emojiRegex) {
          emojiRegex = new RegExp(_emojiRegex, "u");
        }
        if (!emojiRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "emoji",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "uuid") {
        if (!uuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "uuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "nanoid") {
        if (!nanoidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "nanoid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid") {
        if (!cuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid2") {
        if (!cuid2Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid2",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ulid") {
        if (!ulidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ulid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "url") {
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "regex") {
        check.regex.lastIndex = 0;
        const testResult = check.regex.test(input.data);
        if (!testResult) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "regex",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "trim") {
        input.data = input.data.trim();
      } else if (check.kind === "includes") {
        if (!input.data.includes(check.value, check.position)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { includes: check.value, position: check.position },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "toLowerCase") {
        input.data = input.data.toLowerCase();
      } else if (check.kind === "toUpperCase") {
        input.data = input.data.toUpperCase();
      } else if (check.kind === "startsWith") {
        if (!input.data.startsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { startsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "endsWith") {
        if (!input.data.endsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { endsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "datetime") {
        const regex = datetimeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "datetime",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "date") {
        const regex = dateRegex;
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "date",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "time") {
        const regex = timeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "time",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "duration") {
        if (!durationRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "duration",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ip") {
        if (!isValidIP(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ip",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "jwt") {
        if (!isValidJWT(input.data, check.alg)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "jwt",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cidr") {
        if (!isValidCidr(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cidr",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64") {
        if (!base64Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64url") {
        if (!base64urlRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: false,
        local: false,
        message: options
      });
    }
    return this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      offset: options?.offset ?? false,
      local: options?.local ?? false,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "time",
        precision: null,
        message: options
      });
    }
    return this._addCheck({
      kind: "time",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxLength() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodString.create = (params) => {
  return new ZodString({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodString,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
var ZodNumber = class _ZodNumber extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
    this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce) {
      input.data = Number(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.number) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "int") {
        if (!util.isInteger(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_type,
            expected: "integer",
            received: "float",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (floatSafeRemainder(input.data, check.value) !== 0) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "finite") {
        if (!Number.isFinite(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_finite,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: true,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: true,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null;
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
        return true;
      } else if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      } else if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
ZodNumber.create = (params) => {
  return new ZodNumber({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodNumber,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodBigInt = class _ZodBigInt extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce) {
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.bigint) {
      return this._getInvalidInput(input);
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            type: "bigint",
            minimum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            type: "bigint",
            maximum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (input.data % check.value !== BigInt(0)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    });
    return INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodBigInt.create = (params) => {
  return new ZodBigInt({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodBigInt,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = Boolean(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.boolean) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodBoolean.create = (params) => {
  return new ZodBoolean({
    typeName: ZodFirstPartyTypeKind.ZodBoolean,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodDate = class _ZodDate extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = new Date(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.date) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.getTime() < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            message: check.message,
            inclusive: true,
            exact: false,
            minimum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.getTime() > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            message: check.message,
            inclusive: true,
            exact: false,
            maximum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new _ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max != null ? new Date(max) : null;
  }
};
ZodDate.create = (params) => {
  return new ZodDate({
    checks: [],
    coerce: params?.coerce || false,
    typeName: ZodFirstPartyTypeKind.ZodDate,
    ...processCreateParams(params)
  });
};
var ZodSymbol = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.symbol) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodSymbol.create = (params) => {
  return new ZodSymbol({
    typeName: ZodFirstPartyTypeKind.ZodSymbol,
    ...processCreateParams(params)
  });
};
var ZodUndefined = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodUndefined.create = (params) => {
  return new ZodUndefined({
    typeName: ZodFirstPartyTypeKind.ZodUndefined,
    ...processCreateParams(params)
  });
};
var ZodNull = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.null) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodNull.create = (params) => {
  return new ZodNull({
    typeName: ZodFirstPartyTypeKind.ZodNull,
    ...processCreateParams(params)
  });
};
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments);
    this._any = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodAny.create = (params) => {
  return new ZodAny({
    typeName: ZodFirstPartyTypeKind.ZodAny,
    ...processCreateParams(params)
  });
};
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments);
    this._unknown = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodUnknown.create = (params) => {
  return new ZodUnknown({
    typeName: ZodFirstPartyTypeKind.ZodUnknown,
    ...processCreateParams(params)
  });
};
var ZodNever = class extends ZodType {
  _parse(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    });
    return INVALID;
  }
};
ZodNever.create = (params) => {
  return new ZodNever({
    typeName: ZodFirstPartyTypeKind.ZodNever,
    ...processCreateParams(params)
  });
};
var ZodVoid = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodVoid.create = (params) => {
  return new ZodVoid({
    typeName: ZodFirstPartyTypeKind.ZodVoid,
    ...processCreateParams(params)
  });
};
var ZodArray = class _ZodArray extends ZodType {
  _parse(input) {
    const { ctx, status } = this._processInputParams(input);
    const def = this._def;
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (def.exactLength !== null) {
      const tooBig = ctx.data.length > def.exactLength.value;
      const tooSmall = ctx.data.length < def.exactLength.value;
      if (tooBig || tooSmall) {
        addIssueToContext(ctx, {
          code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
          minimum: tooSmall ? def.exactLength.value : void 0,
          maximum: tooBig ? def.exactLength.value : void 0,
          type: "array",
          inclusive: true,
          exact: true,
          message: def.exactLength.message
        });
        status.dirty();
      }
    }
    if (def.minLength !== null) {
      if (ctx.data.length < def.minLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.minLength.message
        });
        status.dirty();
      }
    }
    if (def.maxLength !== null) {
      if (ctx.data.length > def.maxLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.maxLength.message
        });
        status.dirty();
      }
    }
    if (ctx.common.async) {
      return Promise.all([...ctx.data].map((item, i) => {
        return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
      })).then((result2) => {
        return ParseStatus.mergeArray(status, result2);
      });
    }
    const result = [...ctx.data].map((item, i) => {
      return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
    });
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new _ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new _ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new _ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodArray.create = (schema, params) => {
  return new ZodArray({
    type: schema,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: ZodFirstPartyTypeKind.ZodArray,
    ...processCreateParams(params)
  });
};
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    const newShape = {};
    for (const key in schema.shape) {
      const fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else if (schema instanceof ZodArray) {
    return new ZodArray({
      ...schema._def,
      type: deepPartialify(schema.element)
    });
  } else if (schema instanceof ZodOptional) {
    return ZodOptional.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodNullable) {
    return ZodNullable.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodTuple) {
    return ZodTuple.create(schema.items.map((item) => deepPartialify(item)));
  } else {
    return schema;
  }
}
var ZodObject = class _ZodObject extends ZodType {
  constructor() {
    super(...arguments);
    this._cached = null;
    this.nonstrict = this.passthrough;
    this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    const shape = this._def.shape();
    const keys = util.objectKeys(shape);
    this._cached = { shape, keys };
    return this._cached;
  }
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.object) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const { status, ctx } = this._processInputParams(input);
    const { shape, keys: shapeKeys } = this._getCached();
    const extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
      for (const key in ctx.data) {
        if (!shapeKeys.includes(key)) {
          extraKeys.push(key);
        }
      }
    }
    const pairs = [];
    for (const key of shapeKeys) {
      const keyValidator = shape[key];
      const value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      const unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough") {
        for (const key of extraKeys) {
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
        }
      } else if (unknownKeys === "strict") {
        if (extraKeys.length > 0) {
          addIssueToContext(ctx, {
            code: ZodIssueCode.unrecognized_keys,
            keys: extraKeys
          });
          status.dirty();
        }
      } else if (unknownKeys === "strip") {
      } else {
        throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
      }
    } else {
      const catchall = this._def.catchall;
      for (const key of extraKeys) {
        const value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    if (ctx.common.async) {
      return Promise.resolve().then(async () => {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value,
            alwaysSet: pair.alwaysSet
          });
        }
        return syncPairs;
      }).then((syncPairs) => {
        return ParseStatus.mergeObjectSync(status, syncPairs);
      });
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    errorUtil.errToObj;
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          if (issue.code === "unrecognized_keys")
            return {
              message: errorUtil.errToObj(message).message ?? defaultError
            };
          return {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new _ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    const merged = new _ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
    return merged;
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new _ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    const shape = {};
    for (const key of util.objectKeys(mask)) {
      if (mask[key] && this.shape[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    const shape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (!mask[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      const fieldSchema = this.shape[key];
      if (mask && !mask[key]) {
        newShape[key] = fieldSchema;
      } else {
        newShape[key] = fieldSchema.optional();
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (mask && !mask[key]) {
        newShape[key] = this.shape[key];
      } else {
        const fieldSchema = this.shape[key];
        let newField = fieldSchema;
        while (newField instanceof ZodOptional) {
          newField = newField._def.innerType;
        }
        newShape[key] = newField;
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
ZodObject.create = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.strictCreate = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strict",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.lazycreate = (shape, params) => {
  return new ZodObject({
    shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
var ZodUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const options = this._def.options;
    function handleResults(results) {
      for (const result of results) {
        if (result.result.status === "valid") {
          return result.result;
        }
      }
      for (const result of results) {
        if (result.result.status === "dirty") {
          ctx.common.issues.push(...result.ctx.common.issues);
          return result.result;
        }
      }
      const unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return Promise.all(options.map(async (option) => {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    } else {
      let dirty = void 0;
      const issues = [];
      for (const option of options) {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        const result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid") {
          return result;
        } else if (result.status === "dirty" && !dirty) {
          dirty = { result, ctx: childCtx };
        }
        if (childCtx.common.issues.length) {
          issues.push(childCtx.common.issues);
        }
      }
      if (dirty) {
        ctx.common.issues.push(...dirty.ctx.common.issues);
        return dirty.result;
      }
      const unionErrors = issues.map((issues2) => new ZodError(issues2));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
ZodUnion.create = (types, params) => {
  return new ZodUnion({
    options: types,
    typeName: ZodFirstPartyTypeKind.ZodUnion,
    ...processCreateParams(params)
  });
};
var getDiscriminator = (type) => {
  if (type instanceof ZodLazy) {
    return getDiscriminator(type.schema);
  } else if (type instanceof ZodEffects) {
    return getDiscriminator(type.innerType());
  } else if (type instanceof ZodLiteral) {
    return [type.value];
  } else if (type instanceof ZodEnum) {
    return type.options;
  } else if (type instanceof ZodNativeEnum) {
    return util.objectValues(type.enum);
  } else if (type instanceof ZodDefault) {
    return getDiscriminator(type._def.innerType);
  } else if (type instanceof ZodUndefined) {
    return [void 0];
  } else if (type instanceof ZodNull) {
    return [null];
  } else if (type instanceof ZodOptional) {
    return [void 0, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodNullable) {
    return [null, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodBranded) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodReadonly) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodCatch) {
    return getDiscriminator(type._def.innerType);
  } else {
    return [];
  }
};
var ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const discriminator = this.discriminator;
    const discriminatorValue = ctx.data[discriminator];
    const option = this.optionsMap.get(discriminatorValue);
    if (!option) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union_discriminator,
        options: Array.from(this.optionsMap.keys()),
        path: [discriminator]
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return option._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    } else {
      return option._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    const optionsMap = /* @__PURE__ */ new Map();
    for (const type of options) {
      const discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length) {
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      }
      for (const value of discriminatorValues) {
        if (optionsMap.has(value)) {
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        }
        optionsMap.set(value, type);
      }
    }
    return new _ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
function mergeValues(a, b) {
  const aType = getParsedType(a);
  const bType = getParsedType(b);
  if (a === b) {
    return { valid: true, data: a };
  } else if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    const bKeys = util.objectKeys(b);
    const sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length) {
      return { valid: false };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  } else if (aType === ZodParsedType.date && bType === ZodParsedType.date && +a === +b) {
    return { valid: true, data: a };
  } else {
    return { valid: false };
  }
}
var ZodIntersection = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const handleParsed = (parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight)) {
        return INVALID;
      }
      const merged = mergeValues(parsedLeft.value, parsedRight.value);
      if (!merged.valid) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.invalid_intersection_types
        });
        return INVALID;
      }
      if (isDirty(parsedLeft) || isDirty(parsedRight)) {
        status.dirty();
      }
      return { status: status.value, value: merged.data };
    };
    if (ctx.common.async) {
      return Promise.all([
        this._def.left._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        }),
        this._def.right._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        })
      ]).then(([left, right]) => handleParsed(left, right));
    } else {
      return handleParsed(this._def.left._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }), this._def.right._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }));
    }
  }
};
ZodIntersection.create = (left, right, params) => {
  return new ZodIntersection({
    left,
    right,
    typeName: ZodFirstPartyTypeKind.ZodIntersection,
    ...processCreateParams(params)
  });
};
var ZodTuple = class _ZodTuple extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (ctx.data.length < this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      return INVALID;
    }
    const rest = this._def.rest;
    if (!rest && ctx.data.length > this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      status.dirty();
    }
    const items = [...ctx.data].map((item, itemIndex) => {
      const schema = this._def.items[itemIndex] || this._def.rest;
      if (!schema)
        return null;
      return schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
    }).filter((x) => !!x);
    if (ctx.common.async) {
      return Promise.all(items).then((results) => {
        return ParseStatus.mergeArray(status, results);
      });
    } else {
      return ParseStatus.mergeArray(status, items);
    }
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new _ZodTuple({
      ...this._def,
      rest
    });
  }
};
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas)) {
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  }
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class _ZodRecord extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const pairs = [];
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    for (const key in ctx.data) {
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (ctx.common.async) {
      return ParseStatus.mergeObjectAsync(status, pairs);
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    if (second instanceof ZodType) {
      return new _ZodRecord({
        keyType: first,
        valueType: second,
        typeName: ZodFirstPartyTypeKind.ZodRecord,
        ...processCreateParams(third)
      });
    }
    return new _ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
};
var ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    const pairs = [...ctx.data.entries()].map(([key, value], index) => {
      return {
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
        value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
      };
    });
    if (ctx.common.async) {
      const finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted") {
            return INVALID;
          }
          if (key.status === "dirty" || value.status === "dirty") {
            status.dirty();
          }
          finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      const finalMap = /* @__PURE__ */ new Map();
      for (const pair of pairs) {
        const key = pair.key;
        const value = pair.value;
        if (key.status === "aborted" || value.status === "aborted") {
          return INVALID;
        }
        if (key.status === "dirty" || value.status === "dirty") {
          status.dirty();
        }
        finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
ZodMap.create = (keyType, valueType, params) => {
  return new ZodMap({
    valueType,
    keyType,
    typeName: ZodFirstPartyTypeKind.ZodMap,
    ...processCreateParams(params)
  });
};
var ZodSet = class _ZodSet extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const def = this._def;
    if (def.minSize !== null) {
      if (ctx.data.size < def.minSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.minSize.message
        });
        status.dirty();
      }
    }
    if (def.maxSize !== null) {
      if (ctx.data.size > def.maxSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.maxSize.message
        });
        status.dirty();
      }
    }
    const valueType = this._def.valueType;
    function finalizeSet(elements2) {
      const parsedSet = /* @__PURE__ */ new Set();
      for (const element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        if (element.status === "dirty")
          status.dirty();
        parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    if (ctx.common.async) {
      return Promise.all(elements).then((elements2) => finalizeSet(elements2));
    } else {
      return finalizeSet(elements);
    }
  }
  min(minSize, message) {
    return new _ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new _ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodSet.create = (valueType, params) => {
  return new ZodSet({
    valueType,
    minSize: null,
    maxSize: null,
    typeName: ZodFirstPartyTypeKind.ZodSet,
    ...processCreateParams(params)
  });
};
var ZodFunction = class _ZodFunction extends ZodType {
  constructor() {
    super(...arguments);
    this.validate = this.implement;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      });
      return INVALID;
    }
    function makeArgsIssue(args, error) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error
        }
      });
    }
    function makeReturnsIssue(returns, error) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error
        }
      });
    }
    const params = { errorMap: ctx.common.contextualErrorMap };
    const fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      const me = this;
      return OK(async function(...args) {
        const error = new ZodError([]);
        const parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
          error.addIssue(makeArgsIssue(args, e));
          throw error;
        });
        const result = await Reflect.apply(fn, this, parsedArgs);
        const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
          error.addIssue(makeReturnsIssue(result, e));
          throw error;
        });
        return parsedReturns;
      });
    } else {
      const me = this;
      return OK(function(...args) {
        const parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success) {
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        }
        const result = Reflect.apply(fn, this, parsedArgs.data);
        const parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success) {
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        }
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new _ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new _ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  strictImplement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  static create(args, returns, params) {
    return new _ZodFunction({
      args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
};
var ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const lazySchema = this._def.getter();
    return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
ZodLazy.create = (getter, params) => {
  return new ZodLazy({
    getter,
    typeName: ZodFirstPartyTypeKind.ZodLazy,
    ...processCreateParams(params)
  });
};
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
ZodLiteral.create = (value, params) => {
  return new ZodLiteral({
    value,
    typeName: ZodFirstPartyTypeKind.ZodLiteral,
    ...processCreateParams(params)
  });
};
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
var ZodEnum = class _ZodEnum extends ZodType {
  _parse(input) {
    if (typeof input.data !== "string") {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(this._def.values);
    }
    if (!this._cache.has(input.data)) {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Values() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return _ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    const nativeEnumValues = util.getValidEnumValues(this._def.values);
    const ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(util.getValidEnumValues(this._def.values));
    }
    if (!this._cache.has(input.data)) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
ZodNativeEnum.create = (values, params) => {
  return new ZodNativeEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
    ...processCreateParams(params)
  });
};
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === false) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => {
      return this._def.type.parseAsync(data, {
        path: ctx.path,
        errorMap: ctx.common.contextualErrorMap
      });
    }));
  }
};
ZodPromise.create = (schema, params) => {
  return new ZodPromise({
    type: schema,
    typeName: ZodFirstPartyTypeKind.ZodPromise,
    ...processCreateParams(params)
  });
};
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const effect = this._def.effect || null;
    const checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg);
        if (arg.fatal) {
          status.abort();
        } else {
          status.dirty();
        }
      },
      get path() {
        return ctx.path;
      }
    };
    checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
    if (effect.type === "preprocess") {
      const processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async) {
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          const result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          if (result.status === "aborted")
            return INVALID;
          if (result.status === "dirty")
            return DIRTY(result.value);
          if (status.value === "dirty")
            return DIRTY(result.value);
          return result;
        });
      } else {
        if (status.value === "aborted")
          return INVALID;
        const result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        if (result.status === "aborted")
          return INVALID;
        if (result.status === "dirty")
          return DIRTY(result.value);
        if (status.value === "dirty")
          return DIRTY(result.value);
        return result;
      }
    }
    if (effect.type === "refinement") {
      const executeRefinement = (acc) => {
        const result = effect.refinement(acc, checkCtx);
        if (ctx.common.async) {
          return Promise.resolve(result);
        }
        if (result instanceof Promise) {
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        }
        return acc;
      };
      if (ctx.common.async === false) {
        const inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inner.status === "aborted")
          return INVALID;
        if (inner.status === "dirty")
          status.dirty();
        executeRefinement(inner.value);
        return { status: status.value, value: inner.value };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
          if (inner.status === "aborted")
            return INVALID;
          if (inner.status === "dirty")
            status.dirty();
          return executeRefinement(inner.value).then(() => {
            return { status: status.value, value: inner.value };
          });
        });
      }
    }
    if (effect.type === "transform") {
      if (ctx.common.async === false) {
        const base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        const result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise) {
          throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
        }
        return { status: status.value, value: result };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
          if (!isValid(base))
            return INVALID;
          return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
            status: status.value,
            value: result
          }));
        });
      }
    }
    util.assertNever(effect);
  }
};
ZodEffects.create = (schema, effect, params) => {
  return new ZodEffects({
    schema,
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    effect,
    ...processCreateParams(params)
  });
};
ZodEffects.createWithPreprocess = (preprocess, schema, params) => {
  return new ZodEffects({
    schema,
    effect: { type: "preprocess", transform: preprocess },
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    ...processCreateParams(params)
  });
};
var ZodOptional = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.undefined) {
      return OK(void 0);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodOptional.create = (type, params) => {
  return new ZodOptional({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodOptional,
    ...processCreateParams(params)
  });
};
var ZodNullable = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.null) {
      return OK(null);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodNullable.create = (type, params) => {
  return new ZodNullable({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodNullable,
    ...processCreateParams(params)
  });
};
var ZodDefault = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    let data = ctx.data;
    if (ctx.parsedType === ZodParsedType.undefined) {
      data = this._def.defaultValue();
    }
    return this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
ZodDefault.create = (type, params) => {
  return new ZodDefault({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodDefault,
    defaultValue: typeof params.default === "function" ? params.default : () => params.default,
    ...processCreateParams(params)
  });
};
var ZodCatch = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    };
    const result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    if (isAsync(result)) {
      return result.then((result2) => {
        return {
          status: "valid",
          value: result2.status === "valid" ? result2.value : this._def.catchValue({
            get error() {
              return new ZodError(newCtx.common.issues);
            },
            input: newCtx.data
          })
        };
      });
    } else {
      return {
        status: "valid",
        value: result.status === "valid" ? result.value : this._def.catchValue({
          get error() {
            return new ZodError(newCtx.common.issues);
          },
          input: newCtx.data
        })
      };
    }
  }
  removeCatch() {
    return this._def.innerType;
  }
};
ZodCatch.create = (type, params) => {
  return new ZodCatch({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodCatch,
    catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
    ...processCreateParams(params)
  });
};
var ZodNaN = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.nan) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
ZodNaN.create = (params) => {
  return new ZodNaN({
    typeName: ZodFirstPartyTypeKind.ZodNaN,
    ...processCreateParams(params)
  });
};
var BRAND = /* @__PURE__ */ Symbol("zod_brand");
var ZodBranded = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
var ZodPipeline = class _ZodPipeline extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.common.async) {
      const handleAsync = async () => {
        const inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inResult.status === "aborted")
          return INVALID;
        if (inResult.status === "dirty") {
          status.dirty();
          return DIRTY(inResult.value);
        } else {
          return this._def.out._parseAsync({
            data: inResult.value,
            path: ctx.path,
            parent: ctx
          });
        }
      };
      return handleAsync();
    } else {
      const inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      if (inResult.status === "aborted")
        return INVALID;
      if (inResult.status === "dirty") {
        status.dirty();
        return {
          status: "dirty",
          value: inResult.value
        };
      } else {
        return this._def.out._parseSync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      }
    }
  }
  static create(a, b) {
    return new _ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
};
var ZodReadonly = class extends ZodType {
  _parse(input) {
    const result = this._def.innerType._parse(input);
    const freeze = (data) => {
      if (isValid(data)) {
        data.value = Object.freeze(data.value);
      }
      return data;
    };
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodReadonly.create = (type, params) => {
  return new ZodReadonly({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodReadonly,
    ...processCreateParams(params)
  });
};
function cleanParams(params, data) {
  const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
  const p2 = typeof p === "string" ? { message: p } : p;
  return p2;
}
function custom(check, _params = {}, fatal) {
  if (check)
    return ZodAny.create().superRefine((data, ctx) => {
      const r = check(data);
      if (r instanceof Promise) {
        return r.then((r2) => {
          if (!r2) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
        });
      }
      if (!r) {
        const params = cleanParams(_params, data);
        const _fatal = params.fatal ?? fatal ?? true;
        ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
      }
      return;
    });
  return ZodAny.create();
}
var late = {
  object: ZodObject.lazycreate
};
var ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
  ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
  ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
  ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
  ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
  ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
  ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
  ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
  ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
  ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
  ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
  ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
  ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
  ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
  ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
  ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
  ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
  ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
  ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
  ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
  ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
  ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
  ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
  ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
  ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
  ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
  ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
  ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
  ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
  ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
  ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
  ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
  ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
  ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
  ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
  ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = (cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params);
var stringType = ZodString.create;
var numberType = ZodNumber.create;
var nanType = ZodNaN.create;
var bigIntType = ZodBigInt.create;
var booleanType = ZodBoolean.create;
var dateType = ZodDate.create;
var symbolType = ZodSymbol.create;
var undefinedType = ZodUndefined.create;
var nullType = ZodNull.create;
var anyType = ZodAny.create;
var unknownType = ZodUnknown.create;
var neverType = ZodNever.create;
var voidType = ZodVoid.create;
var arrayType = ZodArray.create;
var objectType = ZodObject.create;
var strictObjectType = ZodObject.strictCreate;
var unionType = ZodUnion.create;
var discriminatedUnionType = ZodDiscriminatedUnion.create;
var intersectionType = ZodIntersection.create;
var tupleType = ZodTuple.create;
var recordType = ZodRecord.create;
var mapType = ZodMap.create;
var setType = ZodSet.create;
var functionType = ZodFunction.create;
var lazyType = ZodLazy.create;
var literalType = ZodLiteral.create;
var enumType = ZodEnum.create;
var nativeEnumType = ZodNativeEnum.create;
var promiseType = ZodPromise.create;
var effectsType = ZodEffects.create;
var optionalType = ZodOptional.create;
var nullableType = ZodNullable.create;
var preprocessType = ZodEffects.createWithPreprocess;
var pipelineType = ZodPipeline.create;
var ostring = () => stringType().optional();
var onumber = () => numberType().optional();
var oboolean = () => booleanType().optional();
var coerce = {
  string: ((arg) => ZodString.create({ ...arg, coerce: true })),
  number: ((arg) => ZodNumber.create({ ...arg, coerce: true })),
  boolean: ((arg) => ZodBoolean.create({
    ...arg,
    coerce: true
  })),
  bigint: ((arg) => ZodBigInt.create({ ...arg, coerce: true })),
  date: ((arg) => ZodDate.create({ ...arg, coerce: true }))
};
var NEVER = INVALID;

// src/types/ai.ts
var AI_PRESET_IDS = ["easy", "medium", "hard", "expert", "perfect"];
var AI_PRESET_LABELS = {
  easy: "\uCD08\uAE09",
  medium: "\uC911\uAE09",
  hard: "\uC0C1\uAE09",
  expert: "\uCD5C\uC0C1\uAE09",
  perfect: "\uC644\uC804",
  custom: "\uC0AC\uC6A9\uC790 \uC9C0\uC815"
};
var AI_PRESET_COLORS = {
  easy: "linear-gradient(90deg, #16a34a, #22c25d)",
  medium: "linear-gradient(90deg, #eab308, #f3e260)",
  hard: "linear-gradient(90deg, #ea580c, #fb923c)",
  expert: "linear-gradient(90deg, #b91c1c, #ef4444)",
  perfect: "linear-gradient(90deg, #2563eb, #722ceb)",
  custom: "linear-gradient(90deg, #6b7280, #9ca3af)"
};
var AI_INFO_LABELS = {
  health: "\uC0C1\uB300 \uCCB4\uB825",
  mana: "\uC0C1\uB300 \uB9C8\uB098",
  attackCooldowns: "\uAE30\uBCF8 \uACF5\uACA9 \uCFE8\uB2E4\uC6B4 \uCD94\uC815",
  skillCooldowns: "\uC2A4\uD0AC \uCFE8\uB2E4\uC6B4",
  statuses: "\uC0C1\uB300 \uC0C1\uD0DC \uD45C\uC2DC",
  statusTimers: "\uC0C1\uB300 \uC0C1\uD0DC \uC2DC\uAC04",
  projectiles: "\uD22C\uC0AC\uCCB4",
  meleeHitboxes: "\uADFC\uC811 \uD310\uC815",
  hazards: "\uC704\uD5D8 \uC9C0\uB300",
  wind: "\uBC14\uB78C",
  lightning: "\uBC88\uAC1C",
  recoveryZones: "\uD68C\uBCF5 \uC9C0\uB300",
  vines: "\uB369\uAD74"
};
var AI_ESTIMATION_LABELS = { movement: "\uC774\uB3D9", cooldowns: "\uCFE8\uB2E4\uC6B4", durations: "\uC9C0\uC18D\uC2DC\uAC04", effects: "\uD6A8\uACFC \uAC15\uB3C4", properties: "\uD22C\uC0AC\uCCB4\xB7\uC704\uD5D8 \uC9C0\uB300 \uD2B9\uC131" };
var AI_FORECAST_LABELS = { opponent: "\uC0C1\uB300 \uC6C0\uC9C1\uC784", projectiles: "\uD22C\uC0AC\uCCB4 \uADA4\uC801", environment: "\uD658\uACBD \uC704\uD5D8" };
var AI_INPUT_LABELS = { movement: "\uC774\uB3D9 \uC785\uB825", jump: "\uC810\uD504\xB7\uD558\uAC15 \uC785\uB825", attack: "\uAE30\uBCF8 \uACF5\uACA9 \uC785\uB825", skill: "\uC2A4\uD0AC \uC785\uB825", ultimate: "\uAD81\uADF9\uAE30 \uC785\uB825" };
var AI_INTERNAL_MODES = ["none", "estimated", "exact"];
var AI_HIDDEN_MODES = ["none", "visible", "temporary", "remembered", "all"];
var AI_ATTACK_MODES = ["none", "inferred", "exact"];
var AI_TRAIT_LABELS = {
  aggression: "\uACF5\uACA9\uC131",
  skill: "\uC2A4\uD0AC \uC120\uD638\uB3C4",
  ultimate: "\uAD81\uADF9\uAE30 \uC120\uD638\uB3C4",
  defense: "\uBC29\uC5B4\xB7\uD68C\uD53C",
  spacing: "\uAC70\uB9AC \uC720\uC9C0",
  recovery: "\uD68C\uBCF5\xB7\uC790\uC6D0 \uBCF4\uC874"
};
var NEUTRAL_AI_TRAITS = { aggression: 1, skill: 1, ultimate: 1, defense: 1, spacing: 1, recovery: 1 };
var information = {
  health: true,
  mana: true,
  attackCooldowns: true,
  skillCooldowns: true,
  statuses: true,
  statusTimers: true,
  projectiles: true,
  meleeHitboxes: true,
  hazards: true,
  wind: true,
  lightning: true,
  recoveryZones: true,
  vines: true
};
function preset(index, base) {
  const mode = index === 4 ? "exact" : "estimated";
  const errorPercent = [25, 10, 2, 1, 0][index];
  const estimate = (rounding) => ({ mode, errorPercent, rounding });
  const forecast = (positionError) => ({ horizonMs: [300, 600, 1e3, 1500, 2e3][index], positionError, timingErrorMs: [150, 60, 15, 5, 0][index] });
  const input = (delayMaxMs) => ({ useCommonPrecision: true, useCommonDelay: false, precisionMin: base.precisionMin, precisionMax: base.precisionMax, delayMaxMs });
  return {
    ...base,
    inputDelayMaxMs: [33, 15, 5, 2, 0][index],
    information: { ...information },
    hidden: index < 2 ? "temporary" : index < 4 ? "remembered" : "all",
    hiddenMemoryMs: [3e3, 6e3, 1e4, 12e3, 12e3][index],
    hiddenAttacks: index === 4 ? "exact" : "inferred",
    estimation: { movement: estimate([30, 12, 3, 1, 0][index]), cooldowns: estimate([100, 30, 10, 2, 0][index]), durations: estimate([100, 30, 10, 2, 0][index]), effects: estimate([5, 2, 1, 0.2, 0][index]), properties: estimate([5, 2, 0.5, 0.1, 0][index]) },
    forecasts: { opponent: forecast([80, 30, 6, 1.5, 0][index]), projectiles: forecast([60, 20, 4, 1, 0][index]), environment: forecast([40, 15, 3, 0.5, 0][index]) },
    inputs: { movement: input([20, 8, 1, 0.5, 0][index]), jump: input([35, 15, 3, 1, 0][index]), attack: input([30, 12, 3, 1, 0][index]), skill: input([40, 18, 4, 1.5, 0][index]), ultimate: input([45, 20, 5, 2, 0][index]) },
    learningOptions: { memoryMs: [3e3, 6e3, 1e4, 12e3, 12e3][index], sampleIntervalMs: [150, 100, 50, 50, 50][index], halfLifeMs: [4e3, 8e3, 12e3, 15e3, 15e3][index] }
  };
}
var AI_PRESETS = {
  easy: preset(0, { reactionMin: 200, reactionMax: 300, precisionMin: 75, precisionMax: 85, noise: 28, character: 20, prediction: 25, learning: 15, controlAdaptation: 15, observationInterval: 150 }),
  medium: preset(1, { reactionMin: 125, reactionMax: 200, precisionMin: 85, precisionMax: 95, noise: 10, character: 60, prediction: 67, learning: 50, controlAdaptation: 50, observationInterval: 60 }),
  hard: preset(2, { reactionMin: 75, reactionMax: 125, precisionMin: 98, precisionMax: 100, noise: 1, character: 100, prediction: 100, learning: 100, controlAdaptation: 100, observationInterval: 0 }),
  expert: preset(3, { reactionMin: 25, reactionMax: 75, precisionMin: 100, precisionMax: 100, noise: 0, character: 100, prediction: 100, learning: 100, controlAdaptation: 100, observationInterval: 0 }),
  perfect: preset(4, { reactionMin: 0, reactionMax: 0, precisionMin: 100, precisionMax: 100, noise: 0, character: 100, prediction: 100, learning: 100, controlAdaptation: 100, observationInterval: 0 })
};
function cloneAIParameters(p) {
  return {
    ...p,
    information: { ...p.information },
    learningOptions: { ...p.learningOptions },
    estimation: { movement: { ...p.estimation.movement }, cooldowns: { ...p.estimation.cooldowns }, durations: { ...p.estimation.durations }, effects: { ...p.estimation.effects }, properties: { ...p.estimation.properties } },
    forecasts: { opponent: { ...p.forecasts.opponent }, projectiles: { ...p.forecasts.projectiles }, environment: { ...p.forecasts.environment } },
    inputs: { movement: { ...p.inputs.movement }, jump: { ...p.inputs.jump }, attack: { ...p.inputs.attack }, skill: { ...p.inputs.skill }, ultimate: { ...p.inputs.ultimate } }
  };
}
var createAISettings = (preset2 = "medium") => ({
  difficulty: preset2,
  lastPreset: preset2,
  parameters: cloneAIParameters(AI_PRESETS[preset2]),
  traits: {
    aggression: { automatic: true, value: 1 },
    skill: { automatic: true, value: 1 },
    ultimate: { automatic: true, value: 1 },
    defense: { automatic: true, value: 1 },
    spacing: { automatic: true, value: 1 },
    recovery: { automatic: true, value: 1 }
  }
});
var selectAIPreset = (settings, preset2) => ({
  ...settings,
  difficulty: preset2,
  lastPreset: preset2,
  parameters: cloneAIParameters(AI_PRESETS[preset2])
});
var bounded = (value, min, max, fallback) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
function ordered(min, max, minChanged) {
  return min <= max ? [min, max] : minChanged ? [min, min] : [max, max];
}
function changeAIParameters(settings, changes) {
  const old = settings.parameters;
  const p = cloneAIParameters({ ...old, ...changes });
  for (const key of ["reactionMin", "reactionMax", "observationInterval", "inputDelayMaxMs"]) p[key] = bounded(p[key], 0, 1e3, old[key]);
  for (const key of ["precisionMin", "precisionMax", "noise", "character", "prediction", "learning", "controlAdaptation"]) p[key] = bounded(p[key], 0, 100, old[key]);
  [p.reactionMin, p.reactionMax] = ordered(p.reactionMin, p.reactionMax, changes.reactionMin !== void 0);
  [p.precisionMin, p.precisionMax] = ordered(p.precisionMin, p.precisionMax, changes.precisionMin !== void 0);
  p.hiddenMemoryMs = bounded(p.hiddenMemoryMs, 0, 3e4, old.hiddenMemoryMs);
  for (const key of Object.keys(AI_ESTIMATION_LABELS)) {
    const e = p.estimation[key];
    e.errorPercent = bounded(e.errorPercent, 0, 100, old.estimation[key].errorPercent);
    e.rounding = bounded(e.rounding, 0, key === "durations" || key === "cooldowns" ? 3e4 : key === "movement" ? 2e3 : 100, old.estimation[key].rounding);
  }
  for (const key of Object.keys(AI_FORECAST_LABELS)) {
    const f = p.forecasts[key];
    f.horizonMs = bounded(f.horizonMs, 0, 2e3, old.forecasts[key].horizonMs);
    f.positionError = bounded(f.positionError, 0, 500, old.forecasts[key].positionError);
    f.timingErrorMs = bounded(f.timingErrorMs, 0, 1e3, old.forecasts[key].timingErrorMs);
  }
  for (const key of Object.keys(AI_INPUT_LABELS)) {
    const i = p.inputs[key];
    i.precisionMin = bounded(i.precisionMin, 0, 100, old.inputs[key].precisionMin);
    i.precisionMax = bounded(i.precisionMax, 0, 100, old.inputs[key].precisionMax);
    [i.precisionMin, i.precisionMax] = ordered(i.precisionMin, i.precisionMax, i.precisionMin !== old.inputs[key].precisionMin);
    i.delayMaxMs = bounded(i.delayMaxMs, 0, 1e3, old.inputs[key].delayMaxMs);
  }
  p.learningOptions.memoryMs = bounded(p.learningOptions.memoryMs, 1e3, 3e4, old.learningOptions.memoryMs);
  p.learningOptions.sampleIntervalMs = bounded(p.learningOptions.sampleIntervalMs, 50, 1e3, old.learningOptions.sampleIntervalMs);
  p.learningOptions.halfLifeMs = bounded(p.learningOptions.halfLifeMs, 1e3, 3e4, old.learningOptions.halfLifeMs);
  return { ...settings, difficulty: "custom", parameters: p };
}
var percent = external_exports.number().finite().min(0).max(100);
var milliseconds = external_exports.number().finite().min(0).max(1e3);
var trait = external_exports.object({ automatic: external_exports.boolean(), value: external_exports.number().finite().min(0).max(2) });
var legacySettings = external_exports.object({
  version: external_exports.literal(1),
  settings: external_exports.object({
    difficulty: external_exports.enum(["easy", "medium", "hard", "expert", "perfect", "custom"]),
    lastPreset: external_exports.enum(AI_PRESET_IDS),
    parameters: external_exports.object({
      reactionMin: milliseconds,
      reactionMax: milliseconds,
      precisionMin: percent,
      precisionMax: percent,
      noise: percent,
      character: percent,
      prediction: percent,
      learning: percent,
      observationInterval: milliseconds,
      controlAdaptation: percent.optional(),
      internal: external_exports.enum(["none", "estimated", "exact"]),
      hidden: external_exports.enum(["temporary", "remembered", "all"]),
      information: external_exports.object({ resources: external_exports.boolean(), cooldowns: external_exports.boolean(), statuses: external_exports.boolean(), projectiles: external_exports.boolean(), hazards: external_exports.boolean(), environment: external_exports.boolean() })
    }).refine((p) => p.reactionMin <= p.reactionMax && p.precisionMin <= p.precisionMax),
    traits: external_exports.object({ aggression: trait, skill: trait, ultimate: trait, defense: trait, spacing: trait, recovery: trait })
  })
});
var estimationSchema = (max) => external_exports.object({ mode: external_exports.enum(AI_INTERNAL_MODES), errorPercent: percent, rounding: external_exports.number().finite().min(0).max(max) });
var forecastSchema = external_exports.object({ horizonMs: external_exports.number().finite().min(0).max(2e3), positionError: external_exports.number().finite().min(0).max(500), timingErrorMs: milliseconds });
var inputSchema = external_exports.object({ useCommonPrecision: external_exports.boolean(), useCommonDelay: external_exports.boolean().default(false), precisionMin: percent, precisionMax: percent, delayMaxMs: milliseconds }).refine((p) => p.precisionMin <= p.precisionMax);
var longTime = external_exports.number().finite().min(1e3).max(3e4);
var storedSettings = external_exports.object({
  version: external_exports.literal(2),
  settings: legacySettings.shape.settings.extend({
    parameters: external_exports.object({
      reactionMin: milliseconds,
      reactionMax: milliseconds,
      precisionMin: percent,
      precisionMax: percent,
      inputDelayMaxMs: milliseconds.default(0),
      noise: percent,
      character: percent,
      prediction: percent,
      learning: percent,
      observationInterval: milliseconds,
      controlAdaptation: percent,
      hidden: external_exports.enum(AI_HIDDEN_MODES),
      hiddenMemoryMs: external_exports.number().finite().min(0).max(3e4),
      hiddenAttacks: external_exports.enum(AI_ATTACK_MODES),
      estimation: external_exports.object({ movement: estimationSchema(2e3), cooldowns: estimationSchema(3e4), durations: estimationSchema(3e4), effects: estimationSchema(100), properties: estimationSchema(100) }),
      forecasts: external_exports.object({ opponent: forecastSchema, projectiles: forecastSchema, environment: forecastSchema }),
      inputs: external_exports.object({ movement: inputSchema, jump: inputSchema, attack: inputSchema, skill: inputSchema, ultimate: inputSchema }),
      learningOptions: external_exports.object({ memoryMs: longTime, sampleIntervalMs: external_exports.number().finite().min(50).max(1e3), halfLifeMs: longTime }),
      information: external_exports.object({
        health: external_exports.boolean(),
        mana: external_exports.boolean(),
        attackCooldowns: external_exports.boolean(),
        skillCooldowns: external_exports.boolean(),
        statuses: external_exports.boolean(),
        statusTimers: external_exports.boolean(),
        projectiles: external_exports.boolean(),
        meleeHitboxes: external_exports.boolean(),
        hazards: external_exports.boolean(),
        wind: external_exports.boolean(),
        lightning: external_exports.boolean(),
        recoveryZones: external_exports.boolean(),
        vines: external_exports.boolean()
      })
    }).refine((p) => p.reactionMin <= p.reactionMax && p.precisionMin <= p.precisionMax)
  })
});
var AI_STORAGE_KEY = "mat-die.ai-settings.v2";
var AI_LEGACY_STORAGE_KEY = "mat-die.ai-settings.v1";
function loadAISettings() {
  try {
    const current = localStorage.getItem(AI_STORAGE_KEY);
    if (current !== null) {
      const parsed = storedSettings.safeParse(JSON.parse(current));
      if (parsed.success) {
        const settings = createAISettings(parsed.data.settings.lastPreset);
        Object.assign(settings, parsed.data.settings);
        return settings.difficulty === "custom" ? settings : selectAIPreset(settings, settings.difficulty);
      }
    }
    const legacy = legacySettings.safeParse(JSON.parse(localStorage.getItem(AI_LEGACY_STORAGE_KEY) ?? "null"));
    if (legacy.success) {
      const saved = legacy.data.settings;
      const p = cloneAIParameters(AI_PRESETS[saved.lastPreset]);
      const { internal, information: info, ...values } = saved.parameters;
      Object.assign(p, values, { controlAdaptation: saved.parameters.controlAdaptation ?? p.controlAdaptation });
      for (const key of Object.keys(AI_ESTIMATION_LABELS)) p.estimation[key].mode = internal;
      p.hiddenMemoryMs = 3e3;
      p.hiddenAttacks = internal === "exact" ? "exact" : "inferred";
      p.information = {
        health: info.resources,
        mana: info.resources,
        attackCooldowns: info.cooldowns,
        skillCooldowns: info.cooldowns,
        statuses: info.statuses,
        statusTimers: info.statuses,
        projectiles: info.projectiles,
        meleeHitboxes: info.projectiles,
        hazards: info.hazards,
        wind: info.environment,
        lightning: info.environment,
        recoveryZones: info.environment,
        vines: info.environment
      };
      const migrated = createAISettings(saved.lastPreset);
      Object.assign(migrated, saved, { parameters: p });
      const settings = migrated.difficulty === "custom" ? migrated : selectAIPreset(migrated, migrated.difficulty);
      saveAISettings(settings);
      return settings;
    }
  } catch {
  }
  return createAISettings();
}
function saveAISettings(settings) {
  try {
    localStorage.setItem(AI_STORAGE_KEY, JSON.stringify({ version: 2, settings }));
  } catch {
  }
}

// src/types/game.ts
var CHARACTERS = {
  gladiator: {
    id: "gladiator",
    name: "Gladiator",
    nameKo: "\uAC80\uD22C\uC0AC",
    color: "#dc2626",
    colorClass: "bg-red-600",
    maxHealth: 150,
    maxMana: 100,
    manaRegen: 6.4,
    speed: 4.8,
    attackDamage: 15,
    attackRange: 90,
    attackCooldown: 875,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uAC80\uC744 \uD718\uB458\uB7EC \uADFC\uC811\uD55C \uC801\uC744 \uACF5\uACA9\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uBC29\uC5B4",
      description: "\uC2A4\uD0AC \uBC84\uD2BC\uC744 \uB204\uB974\uACE0 \uC788\uB294 \uB3D9\uC548 \uBC29\uD328\uB97C \uB4E4\uC5B4 \uC804\uBC29\uC758 \uACF5\uACA9\uC744 \uBC29\uC5B4\uD569\uB2C8\uB2E4. \uBC29\uD328\uB97C \uB4DC\uB294 \uB3D9\uC548 \uC774\uB3D9\uC18D\uB3C4\uAC00 50% \uAC10\uC18C\uD569\uB2C8\uB2E4.",
      manaCost: 2,
      // per 0.1 seconds (20%/s)
      cooldown: 0
    },
    ultimate: {
      name: "\uBD84\uB178",
      description: "5\uCD08\uAC04 \uACF5\uACA9\uB825 33% \uC0C1\uC2B9, \uC774\uB3D9\uC18D\uB3C4 25% \uC0C1\uC2B9, \uBC1B\uB294 \uD53C\uD574 20% \uAC10\uC18C, \uCD08\uB2F9 \uCCB4\uB825 3% \uC7AC\uC0DD \uD6A8\uACFC\uAC00 \uC801\uC6A9\uB429\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  archer: {
    id: "archer",
    name: "Archer",
    nameKo: "\uAD81\uC218",
    color: "#16a34a",
    colorClass: "bg-green-600",
    maxHealth: 110,
    maxMana: 100,
    manaRegen: 6.6,
    speed: 5.2,
    attackDamage: 16,
    attackRange: 600,
    attackCooldown: 600,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uD654\uC0B4\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4. \uD654\uC0B4\uC740 \uD3EC\uBB3C\uC120\uC744 \uADF8\uB9AC\uBA70 \uB0A0\uC544\uAC11\uB2C8\uB2E4.",
    passive: "\uC7A5\uAC70\uB9AC \uACF5\uACA9 \uC2DC \uB370\uBBF8\uC9C0\uAC00 15% \uC0C1\uC2B9\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uB3C5\uD654\uC0B4",
      description: "\uB2E4\uC74C 3\uBC1C\uC758 \uAE30\uBCF8 \uACF5\uACA9\uC744 \uB3C5 \uD654\uC0B4\uB85C \uAC15\uD654\uD569\uB2C8\uB2E4. \uD53C\uACA9 \uC2DC 5\uCD08\uAC04 \uB3C5 \uD6A8\uACFC(\uC774\uB3D9\uC18D\uB3C4 25% \uAC10\uC18C, \uC9C0\uC18D \uD53C\uD574)\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.",
      manaCost: 45,
      cooldown: 5500
    },
    ultimate: {
      name: "\uC18D\uC0AC",
      description: "\uD654\uC0B4 8\uBC1C\uC744 \uC804\uBC29\uC73C\uB85C \uC18D\uC0AC\uD569\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  mage: {
    id: "mage",
    name: "Mage",
    nameKo: "\uB9C8\uBC95\uC0AC",
    color: "#7c3aed",
    colorClass: "bg-violet-600",
    maxHealth: 100,
    maxMana: 100,
    manaRegen: 7.2,
    speed: 5,
    attackDamage: 18,
    attackRange: 600,
    attackCooldown: 1e3,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uD30C\uC774\uC5B4\uBCFC\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4. \uD30C\uC774\uC5B4\uBCFC\uC740 \uC9C1\uC120\uC73C\uB85C \uB0A0\uC544\uAC11\uB2C8\uB2E4.",
    skill: {
      name: "\uB300\uD615 \uD30C\uC774\uC5B4\uBCFC",
      description: "\uC0C1\uB300 \uC704\uCE58\uC5D0 \uCEE4\uB2E4\uB780 \uD30C\uC774\uC5B4\uBCFC\uC744 \uD22C\uD558\uD569\uB2C8\uB2E4. \uBA85\uC911 \uC9C0\uC810\uC5D0\uB294 4\uCD08\uAC04 \uC9C0\uC18D\uB418\uB294 \uD654\uC5FC \uC601\uC5ED\uC774 \uC0DD\uC131\uB418\uBA70, \uC801\uC5D0\uAC8C \uBA85\uC911 \uC2DC \uC791\uC740 \uD30C\uC774\uC5B4\uBCFC 5\uAC1C\uAC00 \uCD94\uAC00\uC801\uC73C\uB85C \uD22C\uD558\uB429\uB2C8\uB2E4.",
      manaCost: 40,
      cooldown: 3500
    },
    ultimate: {
      name: "\uAC01\uC131",
      description: "5\uCD08\uAC04 \uACF5\uACA9\uB825\uC774 30%, \uB9C8\uB098 \uC7AC\uC0DD\uB825\uC774 50% \uC0C1\uC2B9\uD558\uBA70, \uBAA8\uB4E0 \uACF5\uACA9\uC774 3\uCD08\uAC04 \uBC1C\uD654 \uD6A8\uACFC(\uC9C0\uC18D \uD53C\uD574)\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uB610\uD55C \uC8FC\uBCC0\uC5D0 \uD654\uC5FC \uACE0\uB9AC\uAC00 \uD615\uC131\uB418\uC5B4 \uC8FC\uC704\uC758 \uC801\uC5D0\uAC8C \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  ninja: {
    id: "ninja",
    name: "Ninja",
    nameKo: "\uB2CC\uC790",
    color: "#1e293b",
    colorClass: "bg-slate-800",
    maxHealth: 125,
    maxMana: 100,
    manaRegen: 6.6,
    speed: 5.5,
    // slightly faster base speed
    attackDamage: 16,
    attackRange: 95,
    attackCooldown: 1e3,
    passive: "\uCE74\uD0C0\uB098\uB85C \uC801\uC758 \uD22C\uC0AC\uCCB4\uB97C \uBC18\uC0AC\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uCE74\uD0C0\uB098\uB97C \uD718\uB458\uB7EC \uADFC\uC811\uD55C \uC801\uC744 \uACF5\uACA9\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uB3CC\uC9C4",
      description: "\uC804\uBC29\uC73C\uB85C \uBE60\uB974\uAC8C \uB3CC\uC9C4\uD569\uB2C8\uB2E4.",
      manaCost: 25,
      cooldown: 1500
    },
    ultimate: {
      name: "\uC740\uC2E0\uC220",
      description: "5\uCD08\uAC04 \uC740\uC2E0\uD574\uC11C \uC774\uB3D9\uC18D\uB3C4\uAC00 50% \uC0C1\uC2B9\uD558\uACE0, \uACF5\uACA9\uB825\uC774 30% \uC0C1\uC2B9\uD569\uB2C8\uB2E4. \uC740\uC2E0 \uC2DC 2\uD68C \uD55C\uC815\uC73C\uB85C \uACF5\uACA9\uC744 \uD68C\uD53C\uD574\uC11C \uD53C\uD574\uB97C \uC548 \uBC1B\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  scientist: {
    id: "scientist",
    name: "Scientist",
    nameKo: "\uACFC\uD559\uC790",
    color: "#0891b2",
    colorClass: "bg-cyan-600",
    maxHealth: 100,
    maxMana: 100,
    manaRegen: 6.7,
    speed: 5,
    attackDamage: 14,
    attackRange: 500,
    attackCooldown: 1e3,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uB290\uB9AC\uAC8C \uB0A0\uC544\uAC00\uB294 \uD50C\uB77C\uC2A4\uD06C\uB97C \uB358\uC9D1\uB2C8\uB2E4. \uD50C\uB77C\uC2A4\uD06C\uAC00 \uAE68\uC9C0\uBA74 3.2\uCD08\uAC04 \uC9C0\uC18D\uB418\uBA70 0.1\uCD08\uB9C8\uB2E4 \uACF5\uACA9\uB825\uC758 10%\uC758 \uD53C\uD574\uB97C \uC785\uD788\uB294 \uB3C5\uC131 \uC9C0\uB300\uB97C \uC0DD\uC131\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uC804\uC790\uCD1D",
      description: "\uC2A4\uD0AC \uBC84\uD2BC\uC744 \uAE38\uAC8C \uB20C\uB7EC \uC5D0\uB108\uC9C0\uB97C \uCDA9\uC804\uD569\uB2C8\uB2E4. \uCDA9\uC804 \uC2DC\uAC04\uC5D0 \uBE44\uB840\uD574 \uC804\uAE30 \uAD6C\uCCB4\uC758 \uD654\uB825\uC774 \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC644\uCDA9 \uC2DC \uD53C\uACA9\uB41C \uC801\uC744 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4. \uACFC\uCDA9\uC804\uD558\uBA74 \uC790\uD3ED\uC73C\uB85C \uB370\uBBF8\uC9C0\uB97C \uBC1B\uC2B5\uB2C8\uB2E4.",
      manaCost: 45,
      cooldown: 5e3
    },
    ultimate: {
      name: "\uD14C\uC2AC\uB77C \uCF54\uC77C",
      description: "\uC81C\uC790\uB9AC\uC5D0 \uD14C\uC2AC\uB77C \uCF54\uC77C\uC744 \uC124\uCE58\uD574\uC11C \uC8FC\uBCC0 \uC801\uC744 \uC790\uB3D9\uC801\uC73C\uB85C \uACF5\uACA9\uD569\uB2C8\uB2E4. \uD14C\uC2AC\uB77C \uCF54\uC77C\uC740 1\uCD08\uC5D0 2%\uC529 \uCCB4\uB825\uC744 \uC783\uC73C\uBA70, \uD30C\uAD34 \uC2DC \uAC15\uB825\uD55C \uD3ED\uBC1C\uC744 \uC77C\uC73C\uD0B5\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  hunter: {
    id: "hunter",
    name: "Hunter",
    nameKo: "\uC0AC\uB0E5\uAFBC",
    color: "#92400e",
    colorClass: "bg-amber-800",
    maxHealth: 140,
    maxMana: 100,
    manaRegen: 6.4,
    speed: 4.6,
    attackDamage: 15,
    attackRange: 140,
    attackCooldown: 1100,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uC9E7\uC740 \uAC70\uB9AC\uB97C \uB0A0\uC544\uAC00\uB294 \uC0B0\uD0C4 5\uBC1C\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4. \uD0C4\uD658 \uB2F9 \uACF5\uACA9\uB825\uC758 30%\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.",
    passive: "\uC0C1\uB300\uBC29\uC758 \uCCB4\uB825\uC774 50% \uC774\uD558\uC77C \uB54C 15%\uC758 \uCD94\uAC00 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.",
    skill: {
      name: "\uADF8\uBB3C \uD22C\uCC99",
      description: "\uD22C\uCC99\uD615 \uADF8\uBB3C\uC744 \uB358\uC838 \uC801\uC911 \uC2DC \uC801\uC744 \uD50C\uB808\uC774\uC5B4 \uCABD\uC73C\uB85C \uC57D\uAC04 \uB04C\uC5B4\uC624\uACE0, 5\uCD08\uAC04 \uD45C\uC2DD\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uD45C\uC2DD \uB300\uC0C1\uC740 \uC0AC\uB0E5\uAFBC\uC5D0\uAC8C \uBC1B\uB294 \uD53C\uD574\uAC00 25% \uC99D\uAC00\uD558\uBA70, \uD53C\uACA9 \uC2DC 1\uCD08\uAC04 \uC774\uB3D9\uC18D\uB3C4\uAC00 20% \uAC10\uC18C\uD569\uB2C8\uB2E4.",
      manaCost: 40,
      cooldown: 4500
    },
    ultimate: {
      name: "\uC9D1\uC911 \uC0AC\uACA9",
      description: "5\uCD08\uAC04 \uC77C\uBC18 \uACF5\uACA9\uC758 \uC9D1\uD0C4\uC728\uC774 2.5\uBC30\uAC00 \uB418\uACE0 \uACF5\uACA9\uB825\uC774 33%, \uC0AC\uAC70\uB9AC\uC640 \uD0C4\uC18D\uC774 25% \uD5A5\uC0C1\uB429\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  reaper: {
    id: "reaper",
    name: "Reaper",
    nameKo: "\uC0AC\uC2E0",
    color: "#475569",
    colorClass: "bg-slate-600",
    maxHealth: 125,
    maxMana: 100,
    manaRegen: 6.9,
    speed: 5.2,
    attackDamage: 15,
    attackRange: 110,
    attackCooldown: 1100,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uB0AB\uC744 \uD718\uB458\uB7EC \uADFC\uC811\uD55C \uC801\uC744 \uACF5\uACA9\uD569\uB2C8\uB2E4. \uB2E4\uB978 \uCE90\uB9AD\uD130\uC758 \uADFC\uC811 \uACF5\uACA9\uC5D0 \uBE44\uD574 \uBC94\uC704\uAC00 \uB113\uC2B5\uB2C8\uB2E4.",
    passive: "\uAC00\uD55C \uB370\uBBF8\uC9C0\uC758 15%\uB9CC\uD07C\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uBC15\uC950",
      description: "\uBD80\uBA54\uB791\uCC98\uB7FC \uB3CC\uC544\uC624\uB294 \uBC15\uC950\uB97C \uB0B4\uBCF4\uB0C5\uB2C8\uB2E4. \uB3CC\uC544\uC62C \uB54C \uC2A4\uD0AC\uB85C \uC785\uD78C \uD53C\uD574\uC758 60%\uB97C \uCD94\uAC00\uC801\uC73C\uB85C \uD68C\uBCF5\uD569\uB2C8\uB2E4.",
      manaCost: 40,
      cooldown: 4e3
    },
    ultimate: {
      name: "\uC720\uCCB4\uD654",
      description: "2.5\uCD08\uAC04 \uBB34\uC801 \uBC0F \uC774\uB3D9 \uC18D\uB3C4\uAC00 70% \uC0C1\uC2B9\uD55C \uC0C1\uD0DC\uB85C \uBE44\uD589\uD558\uBA70, \uC811\uCD09\uD55C \uC801\uC5D0\uAC8C \uC9C0\uC18D \uD53C\uD574\uC640 \uB454\uD654\uB97C \uC785\uD799\uB2C8\uB2E4. \uAD81\uADF9\uAE30 \uC0AC\uC6A9 \uC911 \uD761\uD608 \uD328\uC2DC\uBE0C\uC758 \uD6A8\uACFC\uB294 \uAC00\uD55C \uB370\uBBF8\uC9C0\uC758 33%\uB85C \uC99D\uAC00\uB418\uC5B4 \uC801\uC6A9\uB429\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  "ice-mage": {
    id: "ice-mage",
    name: "Ice Mage",
    nameKo: "\uC5BC\uC74C \uB9C8\uBC95\uC0AC",
    color: "#38bdf8",
    colorClass: "bg-sky-400",
    maxHealth: 110,
    maxMana: 100,
    manaRegen: 7.2,
    speed: 4.8,
    attackDamage: 16,
    attackRange: 600,
    attackCooldown: 1e3,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uB208\uB369\uC774\uB97C \uBC1C\uC0AC\uD569\uB2C8\uB2E4. \uC801\uC911 \uC2DC \uACB0\uBE59 \uAC8C\uC774\uC9C0\uB97C 1\uAC1C \uCD94\uAC00\uD569\uB2C8\uB2E4.",
    passive: "\uACF5\uACA9\uC73C\uB85C \uC0C1\uB300\uBC29\uC5D0\uAC8C \uACB0\uBE59 \uD6A8\uACFC\uB97C \uC785\uD799\uB2C8\uB2E4. \uACB0\uBE59 \uAC8C\uC774\uC9C0 1\uAC1C\uB2F9 \uC774\uB3D9\uC18D\uB3C4\uAC00 10% \uAC10\uC18C\uB429\uB2C8\uB2E4. \uACB0\uBE59 \uAC8C\uC774\uC9C0\uAC00 5\uAC00 \uB418\uBA74 \uACB0\uBE59 \uAC8C\uC774\uC9C0\uB294 \uCD08\uAE30\uD654\uB418\uACE0 1\uCD08\uAC04 \uBE59\uACB0 \uC0C1\uD0DC\uAC00 \uB418\uC5B4 \uD589\uB3D9\uD560 \uC218 \uC5C6\uAC8C \uB418\uACE0, \uACF5\uACA9\uC744 \uBC1B\uC73C\uBA74 25%\uC758 \uCD94\uAC00 \uD53C\uD574\uB97C \uBC1B\uACE0 \uBE59\uACB0 \uC0C1\uD0DC\uAC00 \uD574\uC81C\uB429\uB2C8\uB2E4. 4\uCD08\uAC04 \uD53C\uACA9\uB2F9\uD558\uC9C0 \uC54A\uC73C\uBA74 \uACB0\uBE59 \uAC8C\uC774\uC9C0\uB294 \uCC9C\uCC9C\uD788 \uAC10\uC18C\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uB208\uC0AC\uD0DC",
      description: "\uB300\uD615 \uB208\uB369\uC774\uB97C \uC77C\uB82C\uB85C \uBC1C\uC0AC\uD574 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uACB0\uBE59 \uAC8C\uC774\uC9C0\uB97C \uCD94\uAC00\uD558\uBA70, \uBA40\uB9AC \uBC00\uCCD0\uB0C5\uB2C8\uB2E4.",
      manaCost: 35,
      cooldown: 3500
    },
    ultimate: {
      name: "\uB208\uBCF4\uB77C",
      description: "\uAC70\uB300\uD55C \uC5BC\uC74C \uB369\uC5B4\uB9AC\uB97C \uB358\uC838 \uD2B9\uC815 \uC9C0\uC5ED\uC5D0 6\uCD08\uAC04 \uB208\uBCF4\uB77C\uB97C \uC77C\uC73C\uD0B5\uB2C8\uB2E4. \uB208\uBCF4\uB77C\uB97C \uCC98\uC74C \uBC1C\uC0DD\uC2DC\uD0AC \uB54C \uBC94\uC704 \uB0B4 \uC801\uC744 0.75\uCD08\uAC04 \uBE59\uACB0\uC2DC\uD0B5\uB2C8\uB2E4. \uC601\uC5ED \uB0B4 \uC801\uC740 \uBBF8\uB044\uB7EC\uC9C0\uBA70, \uC11C\uC11C\uD788 \uACB0\uBE59 \uAC8C\uC774\uC9C0\uAC00 \uCD94\uAC00\uB429\uB2C8\uB2E4. \uCD94\uAE30\uC801\uC73C\uB85C \uACB0\uBE59\uC758 \uB454\uD654 \uD6A8\uACFC\uAC00 \uAC15\uD654\uB418\uACE0 \uBE59\uACB0 \uD6A8\uACFC\uC758 \uC9C0\uC18D\uC2DC\uAC04\uC774 1.5\uCD08\uB85C \uC99D\uAC00\uD569\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  hacker: {
    id: "hacker",
    name: "Hacker",
    nameKo: "\uD574\uCEE4",
    color: "#84cc16",
    // lime-500
    colorClass: "bg-lime-500",
    maxHealth: 100,
    maxMana: 100,
    manaRegen: 6.7,
    speed: 5,
    attackDamage: 13,
    attackRange: 600,
    // Ranged character similar to others
    attackCooldown: 750,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uB514\uC9C0\uD138 \uD22C\uC0AC\uCCB4\uB97C \uBC1C\uC0AC\uD569\uB2C8\uB2E4.",
    skill: {
      name: "\uC0AC\uC774\uBC84 \uACF5\uAC04",
      description: "\uC804\uBC29\uC5D0 5\uCD08\uAC04 \uC9C0\uC18D\uB418\uB294 \uC0AC\uAC01\uD615 \uC601\uC5ED\uC744 \uC124\uCE58\uD569\uB2C8\uB2E4. \uC601\uC5ED\uC5D0 \uB2FF\uC740 \uC801\uC740 \uC2A4\uD0AC/\uAD81\uADF9\uAE30 \uC0AC\uC6A9\uC774 \uBD09\uC778\uB429\uB2C8\uB2E4. \uD574\uCEE4\uAC00 \uC774 \uC601\uC5ED \uC548\uC5D0\uC11C \uC801\uC744 \uACF5\uACA9\uD558\uBA74 \uB370\uBBF8\uC9C0\uAC00 25% \uC99D\uAC00\uD558\uACE0 \uC801\uACFC \uC704\uCE58\uB97C \uBC14\uAFC9\uB2C8\uB2E4.",
      manaCost: 35,
      cooldown: 5e3
    },
    ultimate: {
      name: "\uD574\uD0B9",
      description: "4\uCD08\uAC04 \uC0C1\uB300\uBC29\uC744 \uD574\uD0B9\uD558\uC5EC \uACF5\uACA9\uB825\uC744 20% \uAC10\uC18C\uC2DC\uD0A4\uACE0 \uC774\uB3D9\uD0A4\uB97C \uBC18\uC804\uC2DC\uD0B5\uB2C8\uB2E4.",
      manaCost: 100,
      cooldown: 0
    }
  },
  rocketeer: {
    id: "rocketeer",
    name: "Rocketeer",
    nameKo: "\uB85C\uCF13\uD2F0\uC5B4",
    color: "#f97316",
    colorClass: "bg-orange-500",
    maxHealth: 110,
    maxMana: 100,
    manaRegen: 6.4,
    speed: 4.8,
    attackDamage: 16,
    attackRange: 600,
    attackCooldown: 1200,
    attackDescription: "\uC804\uBC29\uC73C\uB85C \uB85C\uCF13\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4.",
    passive: "\uB85C\uCF13\uC740 \uBC1C\uC0AC \uD6C4 1\uCD08 \uB3D9\uC548 \uAC00\uC18D\uD558\uC5EC \uBC1C\uC0AC \uD0C4\uC18D\uC758 160%\uAE4C\uC9C0 \uBE68\uB77C\uC9D1\uB2C8\uB2E4.",
    skill: {
      name: "\uC720\uB3C4 \uB85C\uCF13",
      manaCost: 30,
      cooldown: 3e3,
      description: "\uC0C1\uB300\uB97C \uCD94\uC801\uD558\uB294 \uC720\uB3C4 \uB85C\uCF13\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4."
    },
    ultimate: {
      name: "\uB124\uC774\uD31C",
      manaCost: 100,
      cooldown: 0,
      description: "6\uCD08\uAC04 \uB85C\uCF13\uC774 \uC801\uC911 \uC9C0\uC810\uC5D0 4\uCD08\uAC04 \uC9C0\uC18D\uB418\uB294 \uD654\uC5FC \uC601\uC5ED\uC744 \uB0A8\uAE41\uB2C8\uB2E4. \uB85C\uCF13 \uC9C1\uACA9 \uC2DC 3\uCD08\uAC04 \uBC1C\uD654 \uD6A8\uACFC(\uC9C0\uC18D \uD53C\uD574)\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4."
    }
  }
};
var ARENA = {
  width: 800,
  height: 500,
  padding: 20
};
var PLAYER_SIZE = 40;
var DEFAULT_SETTINGS = {
  ai: createAISettings(),
  maxRounds: 3,
  roundTimeLimit: 60,
  soundEnabled: true,
  gameMode: "multi"
};
var createInitialPlayer = (id, character) => ({
  id,
  character,
  x: id === 1 ? ARENA.padding + 50 : ARENA.width - ARENA.padding - 50 - PLAYER_SIZE,
  y: ARENA.height - ARENA.padding - PLAYER_SIZE - 20,
  // Start on ground
  health: character?.maxHealth ?? 100,
  maxHealth: character?.maxHealth ?? 100,
  mana: character?.maxMana ?? 100,
  maxMana: character?.maxMana ?? 100,
  skillCooldownRemaining: 0,
  attackCooldownRemaining: 0,
  isAttacking: false,
  isUsingSkill: false,
  isUsingUltimate: false,
  facingRight: id === 1,
  velocityX: 0,
  velocityY: 0,
  knockbackVelocityX: 0,
  knockbackVelocityY: 0,
  // Physics
  isGrounded: true,
  lastGroundedTime: Date.now(),
  isJumping: false,
  canDoubleJump: false,
  // Status effects
  isShielding: false,
  isPoisoned: false,
  poisonDuration: 0,
  isSlowed: false,
  slowDuration: 0,
  slowAmount: 0,
  isStunned: false,
  stunDuration: 0,
  isDashing: false,
  isInvisible: false,
  invisibleDuration: 0,
  dodgesRemaining: 0,
  damageBoost: 0,
  speedBoost: 0,
  damageReduction: 0,
  buffDuration: 0,
  poisonArrowsRemaining: 0,
  rootDuration: 0,
  healthRegen: 0,
  regenDuration: 0,
  isInvulnerable: false,
  invulnerableDuration: 0,
  isFlying: false,
  trailPositions: [],
  // Ice Mage specific
  freezeGauge: 0,
  isFrozen: false,
  frozenDuration: 0,
  lastHitByIceMage: 0,
  lastFreezeGaugeDecay: 0,
  // Mage specific
  isBurning: false,
  burnDuration: 0,
  burnDamagePerTick: 0,
  burnIsNapalm: false,
  burnOwner: null,
  lastBurnTick: 0,
  mageUltimateDuration: 0,
  napalmDuration: 0,
  isClone: false,
  createdAt: Date.now(),
  skillChargeStartTime: void 0,
  isChargingSkill: false,
  isMarked: false,
  markDuration: 0,
  markOwnerId: void 0,
  hunterFocusedDuration: 0,
  isEvading: false,
  evadeDuration: 0,
  isSilenced: false,
  silenceDuration: 0,
  isHacked: false,
  hackedDuration: 0
});

// src/types/platform.ts
var GRAVITY = 2600;
var JUMP_FORCE = -880;
var MAX_FALL_SPEED = 1e3;
var COYOTE_TIME = 100;

// src/types/combatPhysics.ts
var FLOOR_Y = ARENA.height - ARENA.padding - PLAYER_SIZE;
var NINJA_DASH_DISTANCE = 280;
var NINJA_PARRY_MS = 120;
var BASIC_MELEE_RULES = {
  gladiator: { xOffset: 0, yOffset: 0, extraWidth: PLAYER_SIZE, height: PLAYER_SIZE, duration: 200, canDeflectProjectiles: false },
  ninja: { xOffset: 0, yOffset: -10, extraWidth: PLAYER_SIZE, height: PLAYER_SIZE * 1.1, duration: NINJA_PARRY_MS, canDeflectProjectiles: true },
  reaper: { xOffset: -10, yOffset: -10, extraWidth: PLAYER_SIZE + 20, height: PLAYER_SIZE + 20, duration: 250, canDeflectProjectiles: false },
  archer: null,
  mage: null,
  scientist: null,
  hunter: null,
  "ice-mage": null,
  hacker: null,
  rocketeer: null
};
function basicMeleeGeometry(player) {
  if (!player.character) return null;
  const rule = BASIC_MELEE_RULES[player.character.id];
  if (!rule) return null;
  return {
    x: (player.facingRight ? player.x : player.x - player.character.attackRange) + rule.xOffset,
    y: player.y + rule.yOffset,
    width: player.character.attackRange + rule.extraWidth,
    height: rule.height,
    duration: rule.duration,
    canDeflectProjectiles: rule.canDeflectProjectiles,
    sourceX: player.x + PLAYER_SIZE / 2
  };
}
var BAT_RETURN_FRACTION = 0.35;
var LIGHTNING_WARNING_MS = 1500;
var LIGHTNING_RADIUS = 40;
var VINE_FADE_MS = 700;
var DEFAULT_PROJECTILE_LIFETIME_MS = 3e3;
var HUNTER_BULLET_LIFETIME_MS = 240;
var POOL_SIZE = { "toxic-pool": 150, "fire-pool": 225, blizzard: 400 };
var ROCKET_SPEED = 600;
var ROCKET_WIDTH = 48;
var ROCKET_HEIGHT = 32;
var ROCKET_EXPLOSION_RADIUS = 75;
var HOMING_ROCKET_SPEED = 600;
var ROCKET_ACCELERATION_MS = 1200;
var ROCKET_MAX_SPEED_FACTOR = 1.6;
var ROCKET_TURN_RATE = Math.PI * 1;
var NAPALM_DURATION_MS = 6e3;
var NAPALM_POOL_DURATION_MS = 4e3;
var isRocket = (projectile) => projectile.type === "rocket" || projectile.type === "homing-rocket";
var clampPlayerX = (x) => Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - PLAYER_SIZE, x));
var shieldFacesX = (defender, sourceCenterX) => defender.isShielding && (sourceCenterX - defender.x - PLAYER_SIZE / 2) * (defender.facingRight ? 1 : -1) > 0;
var playerOverlapsRect = (point, rect, margin = 0) => point.x + PLAYER_SIZE + margin > rect.x && point.x - margin < rect.x + rect.width && point.y + PLAYER_SIZE + margin > rect.y && point.y - margin < rect.y + rect.height;
var overlapsCombatRect = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
function sweptCombatRectTime(projectile, previous, target) {
  const minX = target.x - projectile.width, maxX = target.x + target.width;
  const minY = target.y - projectile.height, maxY = target.y + target.height;
  const dx = projectile.x - previous.x, dy = projectile.y - previous.y;
  let entry = 0, exit = 1;
  for (const [start, delta, min, max] of [[previous.x, dx, minX, maxX], [previous.y, dy, minY, maxY]]) {
    if (delta === 0) {
      if (start < min || start > max) return null;
      continue;
    }
    const a = (min - start) / delta, b = (max - start) / delta;
    entry = Math.max(entry, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (entry > exit) return null;
  }
  return entry <= 1 && exit >= 0 ? entry : null;
}
function findProjectileCoilContact(projectile, zones, previousPosition) {
  return zones.map((zone, index) => ({
    zone,
    index,
    time: previousPosition ? sweptCombatRectTime(projectile, previousPosition, zone) : overlapsCombatRect(projectile, zone) ? 0 : null
  })).filter((contact) => contact.zone.type === "tesla-coil" && contact.zone.ownerId !== projectile.ownerId && !projectile.isHackUltimate && !((projectile.type === "bat" || projectile.type === "large-snowball") && projectile.hitCoilIds?.includes(contact.zone.id)) && contact.time !== null).sort((a, b) => a.time - b.time || a.index - b.index)[0]?.zone;
}
function findMeleeCoilContact(hitbox, zones) {
  return zones.find((zone) => zone.type === "tesla-coil" && zone.ownerId !== hitbox.ownerId && overlapsCombatRect(hitbox, zone));
}
function fireRingOverlapsPlayer(ring, target) {
  const centerX = ring.x + ring.width / 2, centerY = ring.y + ring.height / 2;
  const nearestX = Math.max(target.x, Math.min(centerX, target.x + PLAYER_SIZE));
  const nearestY = Math.max(target.y, Math.min(centerY, target.y + PLAYER_SIZE));
  const nearestDistance = Math.hypot(centerX - nearestX, centerY - nearestY);
  const farthestDistance = Math.max(
    Math.hypot(centerX - target.x, centerY - target.y),
    Math.hypot(centerX - (target.x + PLAYER_SIZE), centerY - target.y),
    Math.hypot(centerX - target.x, centerY - (target.y + PLAYER_SIZE)),
    Math.hypot(centerX - (target.x + PLAYER_SIZE), centerY - (target.y + PLAYER_SIZE))
  );
  const outerRadius = ring.width / 2;
  return nearestDistance <= outerRadius && farthestDistance >= outerRadius - 6;
}
var reaperContactGeometry = (point) => ({
  x: point.x - 30,
  y: point.y - 30,
  width: PLAYER_SIZE + 60,
  height: PLAYER_SIZE + 60
});
function coilExplosionGeometry(coil, reason) {
  return {
    x: coil.x + coil.width / 2 - 100,
    y: coil.y + coil.height / 2 - 100,
    width: reason === "destroyed" ? 240 : 200,
    height: reason === "destroyed" ? 240 : 200,
    damageMultiplier: 32,
    knockbackX: reason === "destroyed" ? 720 : 500,
    knockbackY: reason === "destroyed" ? -200 : -180
  };
}
function stepCoilMotion(next, platforms, deltaTime) {
  if (next.isGrounded) return next;
  next.velocityY = Math.min(MAX_FALL_SPEED, (next.velocityY || 0) + GRAVITY * (deltaTime / 1e3));
  const nextY = next.y + next.velocityY * (deltaTime / 1e3);
  const landing = platforms.find((platform) => next.x + next.width > platform.x && next.x < platform.x + platform.width && next.y + next.height <= platform.y + (platform.type === "one-way" ? 10 : 0) && nextY + next.height >= platform.y);
  if (landing) {
    next.y = landing.y - next.height;
    next.velocityY = 0;
    next.isGrounded = true;
  } else {
    next.y = Math.min(ARENA.height - ARENA.padding - next.height, nextY);
    if (next.y >= ARENA.height - ARENA.padding - next.height) {
      next.velocityY = 0;
      next.isGrounded = true;
    }
  }
  return next;
}
function playerMoveSpeed(player, now) {
  if (!player.character || player.rootDuration > 0) return 0;
  let speed = player.character.speed * 75;
  if (player.isShielding) speed *= 0.5;
  if (player.isChargingSkill) speed *= now - (player.skillChargeStartTime ?? now) >= 875 ? 0.6 : 0.67;
  if (player.isSlowed) speed *= 1 - player.slowAmount;
  speed *= Math.max(0, 1 - player.freezeGauge * 0.1);
  return speed * (1 + player.speedBoost);
}
function sandstormImpulse(now, dt, direction) {
  return (direction === "right" ? 120 : -120) * (1 + Math.sin(now / 500) * 0.5) * dt * 10;
}
function platformCollision(point, newY, vy, platforms) {
  for (const platform of platforms) {
    if (point.x + PLAYER_SIZE <= platform.x || point.x >= platform.x + platform.width) continue;
    if (vy >= 0 && point.y + PLAYER_SIZE <= platform.y + (platform.type === "one-way" ? 10 : 0) && newY + PLAYER_SIZE >= platform.y) {
      return { y: platform.y - PLAYER_SIZE, isGrounded: true, platform };
    }
    if (platform.type === "solid" && vy < 0 && point.y >= platform.y + platform.height && newY < platform.y + platform.height) {
      return { y: platform.y + platform.height, isGrounded: false, platform: null };
    }
  }
  return { y: newY, isGrounded: false, platform: null };
}
function stepPlayerForces(next, deltaTime) {
  if (!next.isFlying && (!next.isGrounded || next.velocityY < 0)) {
    next.velocityY += GRAVITY * (deltaTime / 1e3);
    next.velocityY = Math.min(MAX_FALL_SPEED, next.velocityY);
  } else if (next.isFlying) next.velocityY = 0;
  for (const key of ["knockbackVelocityX", "knockbackVelocityY"]) {
    if (Math.abs(next[key]) > 10) next[key] *= Math.pow(0.9, deltaTime / 16);
    else next[key] = 0;
  }
  return next;
}
function stepPlayerMovement(next, input, platforms, inBlizzard, now, deltaTime) {
  if (next.isStunned || next.isFrozen) {
    next.x = clampPlayerX(next.x + next.knockbackVelocityX * (deltaTime / 1e3));
    let newY2 = next.y + (next.velocityY + next.knockbackVelocityY) * (deltaTime / 1e3);
    const result2 = !next.isFlying ? platformCollision(next, newY2, next.velocityY + next.knockbackVelocityY, platforms) : null;
    if (result2?.isGrounded && !next.isFlying) {
      newY2 = result2.y;
      next.velocityY = 0;
      next.knockbackVelocityY = 0;
      next.isGrounded = true;
    } else next.isGrounded = false;
    next.y = Math.max(ARENA.padding, Math.min(FLOOR_Y, newY2));
    return next;
  }
  const speed = playerMoveSpeed(next, now) / 75;
  let dx = Number(input.right) - Number(input.left), dy = 0;
  if (next.isFlying) {
    dy = Number(input.down) - Number(input.jump);
    if (dx === 0) dx = next.facingRight ? 1 : -1;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
      dx /= length;
      dy /= length;
    }
  }
  if (dx > 0) next.facingRight = true;
  else if (dx < 0) next.facingRight = false;
  const moveAmount = speed * (deltaTime / 16) * 1.2;
  if (inBlizzard) {
    next.velocityX += dx * (speed * 100) * (deltaTime / 1e3);
    next.velocityX *= Math.pow(0.99, deltaTime / 16);
    let newX = next.x + next.velocityX * (deltaTime / 1e3);
    newX += next.knockbackVelocityX * (deltaTime / 1e3);
    next.x = clampPlayerX(newX);
    if (next.x <= ARENA.padding || next.x >= ARENA.width - ARENA.padding - PLAYER_SIZE) next.velocityX *= -0.5;
  } else {
    let newX = next.x + dx * moveAmount;
    newX += next.knockbackVelocityX * (deltaTime / 1e3);
    next.x = clampPlayerX(newX);
    next.velocityX = 0;
  }
  const canJump = next.isGrounded || now - next.lastGroundedTime < COYOTE_TIME;
  if (input.jump && canJump && !next.isJumping) {
    next.velocityY = JUMP_FORCE;
    next.isJumping = true;
    next.isGrounded = false;
  }
  if (!input.jump) next.isJumping = false;
  let newY = next.y;
  if (next.isFlying) newY += dy * moveAmount;
  else newY += next.velocityY * (deltaTime / 1e3);
  newY += next.knockbackVelocityY * (deltaTime / 1e3);
  const result = !next.isFlying ? platformCollision(next, newY, next.velocityY + next.knockbackVelocityY, platforms) : null;
  if (result?.isGrounded) {
    newY = result.y;
    next.velocityY = 0;
    next.knockbackVelocityY = 0;
    next.isGrounded = true;
    next.lastGroundedTime = now;
    if (input.down && result.platform?.type === "one-way" && !next.isJumping) {
      next.isGrounded = false;
      newY += 25;
      next.velocityY = 300;
    }
  } else next.isGrounded = false;
  newY = Math.max(ARENA.padding, Math.min(FLOOR_Y, newY));
  if (newY >= FLOOR_Y) {
    newY = FLOOR_Y;
    next.velocityY = 0;
    next.knockbackVelocityY = 0;
    next.isGrounded = true;
    next.lastGroundedTime = now;
  }
  next.y = newY;
  return next;
}
function fallStep(point, velocityY, dt, platforms) {
  const vy = Math.min(MAX_FALL_SPEED, velocityY + GRAVITY * dt);
  const result = platformCollision(point, point.y + vy * dt, vy, platforms);
  return { y: Math.max(ARENA.padding, Math.min(FLOOR_Y, result.y)), vy: result.isGrounded || result.y >= FLOOR_Y ? 0 : vy };
}
function advanceProjectile(projectile, owner, now, dt, target) {
  return stepProjectileMotion({ ...projectile }, owner, now, dt, target);
}
function stepProjectileMotion(next, owner, now, dt, target) {
  if (isRocket(next)) {
    const initialSpeed = next.initialSpeed ?? (next.type === "rocket" ? ROCKET_SPEED : HOMING_ROCKET_SPEED);
    next.initialSpeed = initialSpeed;
    next.flightTimeMs = (next.flightTimeMs ?? 0) + Math.max(0, dt) * 1e3;
    const speed = initialSpeed * (1 + (ROCKET_MAX_SPEED_FACTOR - 1) * Math.min(1, next.flightTimeMs / ROCKET_ACCELERATION_MS));
    let angle = Math.atan2(next.velocityY, next.velocityX);
    if (next.type === "homing-rocket" && target && !target.isInvisible) {
      const dx = target.x + PLAYER_SIZE / 2 - next.x - next.width / 2;
      const dy = target.y + PLAYER_SIZE / 2 - next.y - next.height / 2;
      if (Math.hypot(dx, dy) > 0) {
        const desired = Math.atan2(dy, dx);
        const difference = Math.atan2(Math.sin(desired - angle), Math.cos(desired - angle));
        const limit = ROCKET_TURN_RATE * Math.max(0, dt);
        angle += Math.max(-limit, Math.min(limit, difference));
      }
    }
    next.velocityX = Math.cos(angle) * speed;
    next.velocityY = Math.sin(angle) * speed;
  }
  if (next.isReturning) {
    const age = now - next.createdAt;
    const nextX = next.x + next.velocityX * dt;
    const nextY = next.y + next.velocityY * dt;
    const bounds = age > 50 && (nextX < ARENA.padding || nextX > ARENA.width - ARENA.padding - next.width || nextY < ARENA.padding || nextY > ARENA.height - ARENA.padding - next.height);
    const startingReturn = next.type === "bat" && next.returnPhase !== "returning" && (age > next.lifetime * BAT_RETURN_FRACTION || bounds);
    if (startingReturn || next.type !== "bat" && age > next.lifetime * BAT_RETURN_FRACTION) {
      const dx = owner.x + PLAYER_SIZE / 2 - next.x - next.width / 2;
      const dy = owner.y + PLAYER_SIZE / 2 - next.y - next.height / 2;
      const distance = Math.hypot(dx, dy);
      if (next.type === "bat") next.returnPhase = "returning";
      if (distance > 0) {
        const speed = next.type === "bat" ? 650 : 750;
        next.velocityX = dx / distance * speed;
        next.velocityY = dy / distance * speed;
      }
    }
  }
  next.x += next.velocityX * dt;
  next.y += next.velocityY * dt;
  if (next.type === "bat") {
    const x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - next.width, next.x));
    const y = Math.max(ARENA.padding, Math.min(ARENA.height - ARENA.padding - next.height, next.y));
    if (x !== next.x || y !== next.y) {
      next.x = x;
      next.y = y;
      next.returnPhase = "returning";
      const dx = owner.x + PLAYER_SIZE / 2 - x - next.width / 2;
      const dy = owner.y + PLAYER_SIZE / 2 - y - next.height / 2;
      const distance = Math.hypot(dx, dy);
      if (distance > 0) {
        next.velocityX = dx / distance * 750;
        next.velocityY = dy / distance * 750;
      }
    }
  }
  if (next.hasGravity) next.velocityY += next.gravity * dt;
  return next;
}
function stepPlayerSlowAndRoot(next, deltaTime) {
  if (next.slowDuration > 0) {
    next.slowDuration -= deltaTime;
    if (next.slowDuration <= 0) {
      next.isSlowed = false;
      next.slowDuration = 0;
      next.slowAmount = 0;
    }
  }
  if (next.rootDuration > 0) {
    next.rootDuration -= deltaTime;
    if (next.rootDuration <= 0) {
      next.rootDuration = 0;
    }
  }
  return next;
}
function stepPlayerCrowdControl(next, opponent, zones, now, deltaTime) {
  if (next.stunDuration > 0) {
    next.stunDuration -= deltaTime;
    if (next.stunDuration <= 0) {
      next.isStunned = false;
      next.stunDuration = 0;
    }
  }
  if (next.frozenDuration > 0) {
    next.frozenDuration -= deltaTime;
    if (next.frozenDuration <= 0) {
      next.isFrozen = false;
      next.frozenDuration = 0;
    }
  }
  if (opponent.character?.id === "ice-mage") {
    if (next.freezeGauge >= 5) {
      next.isFrozen = true;
      let freezeDur = 1e3;
      const inBlizzard = zones.some(
        (z) => z.type === "blizzard" && playerOverlapsRect(next, z)
      );
      if (inBlizzard) {
        freezeDur *= 1.5;
      }
      next.frozenDuration = freezeDur;
      next.freezeGauge = 0;
    } else if (next.freezeGauge > 0 && now - next.lastHitByIceMage > 4e3) {
      if (now - (next.lastFreezeGaugeDecay || 0) > 1500) {
        next.freezeGauge = Math.max(0, next.freezeGauge - 1);
        next.lastFreezeGaugeDecay = now;
      }
    }
  }
  return next;
}
function stepPlayerMobilityBuffs(next, deltaTime) {
  if (next.invisibleDuration > 0) {
    next.invisibleDuration -= deltaTime;
    if (next.invisibleDuration <= 0) {
      next.isInvisible = false;
      next.invisibleDuration = 0;
      next.dodgesRemaining = 0;
      next.damageBoost = 0;
      next.speedBoost = 0;
    }
  }
  if (next.buffDuration > 0) {
    next.buffDuration -= deltaTime;
    if (next.buffDuration <= 0) {
      next.damageBoost = 0;
      next.speedBoost = 0;
      next.damageReduction = 0;
      next.buffDuration = 0;
    }
  }
  if (next.invulnerableDuration > 0) {
    next.invulnerableDuration -= deltaTime;
    if (next.invulnerableDuration <= 0) {
      next.isInvulnerable = false;
      next.invulnerableDuration = 0;
      next.isFlying = false;
      if (next.character?.id === "reaper") {
        next.speedBoost = 0;
        next.trailPositions = [];
      }
    }
  }
  return next;
}

// src/types/projectile.ts
function scientistOrbLaunch(player, chargeDuration, baseDamage) {
  const chargeLevel = Math.min(1, chargeDuration / 1500);
  return {
    type: "electric-orb",
    x: player.x + PLAYER_SIZE / 2,
    y: player.y + PLAYER_SIZE / 2,
    velocityX: (player.facingRight ? 1 : -1) * 850,
    velocityY: 0,
    damage: baseDamage * (1.25 + 1.25 * chargeLevel),
    width: 33 + 17 * chargeLevel,
    height: 33 + 17 * chargeLevel,
    knockback: 80 + 140 * chargeLevel,
    slowAmount: chargeLevel >= 0.5 ? 0.3 : 0.2,
    slowDuration: chargeLevel >= 0.5 ? 5e3 : 4e3,
    stunDuration: chargeLevel >= 1 ? 1500 : 0,
    chargeLevel
  };
}
function hunterNetLaunch(player, baseDamage) {
  return {
    type: "net",
    x: player.x + PLAYER_SIZE / 2,
    y: player.y,
    velocityX: (player.facingRight ? 1 : -1) * 750,
    velocityY: -105,
    damage: baseDamage * 0.2
  };
}
var BASIC_PROJECTILE_RULES = {
  gladiator: null,
  ninja: null,
  reaper: null,
  hunter: null,
  archer: { type: "arrow", speed: 1e3, velocityY: -80, damageMultiplier: 1 },
  mage: { type: "fireball", speed: 780, velocityY: 0, damageMultiplier: 1 },
  scientist: { type: "flask", speed: 640, velocityY: -105, damageMultiplier: 0.5 },
  "ice-mage": { type: "snowball", speed: 700, velocityY: 0, damageMultiplier: 1 },
  hacker: { type: "hacker-missile", speed: 800, velocityY: 0, damageMultiplier: 1 },
  rocketeer: { type: "rocket", speed: ROCKET_SPEED, velocityY: 0, damageMultiplier: 1 }
};
function basicProjectileLaunches(player, baseDamage) {
  if (!player.character) return [];
  const direction = player.facingRight ? 1 : -1;
  if (player.character.id === "hunter") {
    const focused = (player.hunterFocusedDuration || 0) > 0;
    const spreadFactor = focused ? 0.4 : 1, speedMultiplier = focused ? 1.25 : 1;
    const damageMultiplier = focused ? 1.33 : 1;
    return Array.from({ length: 5 }, (_, index) => {
      const spreadAngle = (index - 2) * 8 * spreadFactor;
      const radians = spreadAngle * (Math.PI / 180);
      return {
        type: focused ? "super-bullet" : "bullet",
        velocityX: direction * 1250 * speedMultiplier * Math.cos(radians),
        velocityY: 875 * Math.sin(radians),
        damage: baseDamage * 0.3 * damageMultiplier
      };
    });
  }
  const rule = BASIC_PROJECTILE_RULES[player.character.id];
  if (!rule) return [];
  return [{
    type: player.character.id === "archer" && player.poisonArrowsRemaining > 0 ? "poison-arrow" : rule.type,
    velocityX: direction * rule.speed,
    velocityY: rule.velocityY,
    damage: baseDamage * rule.damageMultiplier
  }];
}
function projectilePierces(projectile, _target) {
  return projectile.type === "large-snowball" || projectile.type === "bat";
}
function projectileImpactZone(projectile) {
  if (projectile.isNapalm) return {
    type: "fire-pool",
    damage: projectile.firePoolDamage ?? projectile.damage * 0.1,
    duration: projectile.firePoolDuration,
    isNapalm: true
  };
  if (projectile.type === "blizzard-stone") return {
    type: "blizzard",
    damage: projectile.damage,
    duration: 6e3,
    isNapalm: false
  };
  if (!projectile.createsFirePool) return null;
  const toxic = projectile.type === "flask";
  return {
    type: toxic ? "toxic-pool" : "fire-pool",
    damage: projectile.damage * (toxic ? 0.2 : 0.03),
    duration: projectile.firePoolDuration,
    isNapalm: false
  };
}
var getProjectileCollisionTime = (projectile, previousPosition, target) => {
  const minX = target.x - projectile.width;
  const maxX = target.x + target.width;
  const minY = target.y - projectile.height;
  const maxY = target.y + target.height;
  const deltaX = projectile.x - previousPosition.x;
  const deltaY = projectile.y - previousPosition.y;
  let entryTime = 0;
  let exitTime = 1;
  if (deltaX === 0) {
    if (previousPosition.x < minX || previousPosition.x > maxX) return null;
  } else {
    const firstIntersection = (minX - previousPosition.x) / deltaX;
    const secondIntersection = (maxX - previousPosition.x) / deltaX;
    entryTime = Math.max(entryTime, Math.min(firstIntersection, secondIntersection));
    exitTime = Math.min(exitTime, Math.max(firstIntersection, secondIntersection));
    if (entryTime > exitTime) return null;
  }
  if (deltaY === 0) {
    if (previousPosition.y < minY || previousPosition.y > maxY) return null;
  } else {
    const firstIntersection = (minY - previousPosition.y) / deltaY;
    const secondIntersection = (maxY - previousPosition.y) / deltaY;
    entryTime = Math.max(entryTime, Math.min(firstIntersection, secondIntersection));
    exitTime = Math.min(exitTime, Math.max(firstIntersection, secondIntersection));
    if (entryTime > exitTime) return null;
  }
  return entryTime <= 1 && exitTime >= 0 ? entryTime : null;
};
var checkProjectileCollision = (projectile, previousPosition, target) => getProjectileCollisionTime(projectile, previousPosition, target) !== null;
var createExplosionEffect = (projectile, x, y, now) => ({
  id: `explosion-${projectile.id}-${now}`,
  type: projectile.type,
  x,
  y,
  radius: Math.max(projectile.explosionRadius, projectile.width / 2, projectile.height / 2),
  createdAt: now,
  duration: 400
});
var PROJECTILE_PROPERTIES = {
  rocket: { width: ROCKET_WIDTH, height: ROCKET_HEIGHT, isExplosive: true, explosionRadius: ROCKET_EXPLOSION_RADIUS },
  "homing-rocket": { width: ROCKET_WIDTH, height: ROCKET_HEIGHT, isExplosive: true, explosionRadius: ROCKET_EXPLOSION_RADIUS },
  arrow: { width: 56, height: 12, hasGravity: true, gravity: 190 },
  "poison-arrow": { width: 56, height: 12, hasGravity: true, gravity: 190, isPoisonous: true, poisonDuration: 5e3, slowAmount: 0.25, slowDuration: 5e3 },
  fireball: { width: 24, height: 24, isExplosive: true, explosionRadius: 50, canBeDeflected: true },
  "large-fireball": { width: 42, height: 42, isExplosive: true, explosionRadius: 200, createsFirePool: true, firePoolDuration: 4e3, canBeDeflected: false },
  meteor: { width: 20, height: 20, hasGravity: false, isExplosive: true, explosionRadius: 40, canBeDeflected: false },
  flask: { width: 18, height: 18, hasGravity: true, gravity: 220, isExplosive: true, explosionRadius: 45, createsFirePool: true, firePoolDuration: 3200 },
  "electric-orb": { width: 33, height: 33, isExplosive: true, explosionRadius: 125, knockback: 160, slowAmount: 0.4, slowDuration: 4e3, stunDuration: 1e3, canBeDeflected: false },
  bullet: { width: 10, height: 8, lifetime: HUNTER_BULLET_LIFETIME_MS, knockback: 10 },
  "super-bullet": { width: 10, height: 8, lifetime: HUNTER_BULLET_LIFETIME_MS, knockback: 15 },
  bat: { width: 75, height: 75, lifetime: 3600, canBeDeflected: false, isReturning: true, returnPhase: "outbound", hasHitForward: false, hasHitReturn: false },
  snowball: { width: 24, height: 24, canBeDeflected: true },
  "large-snowball": { width: 33, height: 33, knockback: 150, lifetime: 1400, canBeDeflected: true },
  "blizzard-stone": { width: 45, height: 45, hasGravity: true, gravity: 600 },
  // Heavy gravity for arcing.
  net: { width: 45, height: 45, hasGravity: true, gravity: 325, lifetime: 3500, canBeDeflected: false },
  "hacker-missile": { width: 24, height: 24, canBeDeflected: true },
  hacking: { width: 1, height: 1, canBeDeflected: false, lifetime: 100 }
};
function projectileProperties(type, velocityX = 0, velocityY = 0) {
  const properties = {
    type,
    width: 10,
    height: 10,
    hasGravity: false,
    gravity: 0,
    isExplosive: false,
    explosionRadius: 0,
    lifetime: DEFAULT_PROJECTILE_LIFETIME_MS,
    isPoisonous: false,
    poisonDuration: 0,
    slowAmount: 0,
    slowDuration: 0,
    stunDuration: 0,
    knockback: 0,
    createsFirePool: false,
    firePoolDuration: 0,
    canBeDeflected: true,
    isReturning: false,
    damageAccumulated: 0,
    hasHitForward: false,
    hasHitReturn: false,
    ...PROJECTILE_PROPERTIES[type]
  };
  return type === "rocket" || type === "homing-rocket" ? { ...properties, initialSpeed: Math.hypot(velocityX, velocityY), flightTimeMs: 0 } : properties;
}
var createProjectile = (type, ownerId, x, y, velocityX, velocityY, damage, context) => {
  const id = `${type}-${context?.now ?? Date.now()}-${context ? context.random() : Math.random()}`;
  const createdAt = context?.now ?? Date.now();
  const properties = projectileProperties(type, velocityX, velocityY);
  return {
    id,
    type,
    ownerId,
    x: x - properties.width / 2,
    y: y - properties.height / 2,
    velocityX,
    velocityY,
    damage,
    ...properties,
    createdAt,
    lastHitTime: {}
  };
};
var HAZARD_PROPERTIES = {
  "fire-pool": {},
  "electric-explosion": {},
  "toxic-pool": { width: POOL_SIZE["toxic-pool"], height: POOL_SIZE["toxic-pool"] },
  "tesla-coil": { width: 40, height: 60, health: 175, maxHealth: 175, attackRange: 225, attackCooldown: 100 },
  "bear-trap": { width: 45, height: 20 },
  blizzard: { width: POOL_SIZE.blizzard, height: POOL_SIZE.blizzard },
  "fire-ring": { width: 180, height: 180 },
  "packet-block-zone": { width: 250, height: 250 }
};
function hazardProperties(type) {
  return { width: POOL_SIZE["fire-pool"], height: POOL_SIZE["fire-pool"], tickRate: 100, ...HAZARD_PROPERTIES[type] };
}
var createHazardZone = (type, ownerId, x, y, damage, duration, context) => {
  const properties = hazardProperties(type);
  const base = {
    id: `${type}-${context?.now ?? Date.now()}-${context ? context.random() : Math.random()}`,
    type,
    ownerId,
    x,
    y,
    width: properties.width,
    height: properties.height,
    damage,
    tickRate: properties.tickRate,
    lastTick: context?.now ?? Date.now(),
    duration,
    createdAt: context?.now ?? Date.now()
  };
  if (type === "tesla-coil") {
    return {
      ...base,
      health: properties.health,
      maxHealth: properties.maxHealth,
      attackRange: properties.attackRange,
      attackCooldown: properties.attackCooldown,
      lastAttack: context?.now ?? Date.now()
    };
  }
  return base;
};
var createAttackHitbox = (ownerId, x, y, width, height, damage, duration, canDeflect = false, sourceX, context) => ({
  id: `attack-${context?.now ?? Date.now()}-${context ? context.random() : Math.random()}`,
  ownerId,
  x,
  y,
  width,
  height,
  damage,
  duration,
  createdAt: context?.now ?? Date.now(),
  knockback: 50,
  canDeflectProjectiles: canDeflect,
  sourceX
});

// src/hooks/ai/matchup.ts
function matchupTactics(player, opponent, frame, preferred, strategy) {
  const enemy = opponent.character.id;
  let flank;
  const ranged = !["gladiator", "ninja", "reaper"].includes(player.character.id);
  if (enemy === "gladiator" && strategy !== "kite" && shieldFacesX(opponent, player.x + PLAYER_SIZE / 2)) {
    const back = { x: clampPlayerX(opponent.x + (opponent.facingRight ? -1 : 1) * (ranged ? 100 : 65)), y: opponent.y };
    const reachableSide = Math.abs(back.x - opponent.x) >= PLAYER_SIZE && (frame.world.mapId !== "volcano" || frame.world.platforms.some((p) => p.id !== "ground" && Math.abs(p.y - back.y - PLAYER_SIZE) < 12 && back.x >= p.x && back.x + PLAYER_SIZE <= p.x + p.width));
    if (reachableSide) {
      flank = back;
      preferred = 0;
      strategy = "flank";
    }
  }
  if (enemy === "scientist" && opponent.isChargingSkill && !opponent.isInvulnerable && strategy !== "kite") {
    preferred = Math.min(preferred, ranged ? 170 : 55);
    strategy = "pressure";
  }
  if (ranged && (enemy === "hunter" && (opponent.hunterFocusedDuration > 0 || player.isMarked && player.markOwnerId === opponent.id) || enemy === "ice-mage" && player.freezeGauge >= 3)) {
    preferred = Math.max(preferred, enemy === "hunter" ? 375 : 350);
    strategy = "kite";
  }
  if (enemy === "reaper" && opponent.isFlying && opponent.invulnerableDuration > 500) {
    preferred = Math.max(preferred, 350);
    strategy = "kite";
  }
  if (enemy === "rocketeer") {
    const recovering = opponent.attackCooldownRemaining > 500 && (opponent.skillCooldownRemaining > 300 || opponent.mana < opponent.character.skill.manaCost);
    if (!ranged && recovering && strategy !== "kite") {
      preferred = Math.min(preferred, player.character.attackRange * 0.6);
      strategy = "pressure";
    } else if (ranged && opponent.napalmDuration > 0) {
      preferred = Math.max(preferred, 360);
      strategy = "kite";
    }
  }
  return { preferred, strategy, flank };
}
function opponentLineRisk(opponent, point, enemyPoint, elapsed, now) {
  const firingRight = opponent.facingRight;
  const inFront = (point.x - enemyPoint.x) * (firingRight ? 1 : -1) > 0;
  if (opponent.character.id === "rocketeer" && opponent.napalmDuration > 0 && inFront && Math.abs(point.y - enemyPoint.y) < 32 && Math.abs(point.x - enemyPoint.x) < 600 && opponent.attackCooldownRemaining <= elapsed * 1e3) return 35;
  if (!inFront || Math.abs(point.y - enemyPoint.y) > 32) return 0;
  if (opponent.character.id === "archer" && opponent.archerBurstRemaining > 0 && elapsed < opponent.archerBurstRemaining * 0.08) return 90;
  if (opponent.character.id === "scientist" && opponent.isChargingSkill && now - opponent.skillChargeStartTime + elapsed * 1e3 > 1200) return 45;
  return 0;
}

// src/hooks/ai/learning.ts
var createOpponentModel = () => ({
  samples: [],
  velocityX: 0,
  transitions: Array(9).fill(0),
  jumpCount: 0,
  jumpCadenceCount: 0,
  jumpInterval: 0,
  groundedCount: 0,
  attackInterval: 0,
  attackCount: 0,
  turnInterval: 0,
  turnCount: 0,
  reactionCount: 0,
  reactionJump: 0,
  reactionAway: 0
});
function resetObservation(model) {
  return { ...model, last: void 0, samples: [], velocityX: 0, lastAttackAt: void 0, lastTurnAt: void 0, lastJumpAt: void 0, reactionAt: void 0 };
}
function observeOpponent(model, player, observer, now, options) {
  if (model.last?.time === now) return model;
  const last = model.last;
  const dt = last ? (now - last.time) / 1e3 : 0;
  const disabled = player.isStunned || player.isFrozen || player.rootDuration > 0 || player.isDashing;
  const maxSpeed = playerMoveSpeed(player, now);
  const rawVelocity = last && dt > 0 ? (player.x - last.x) / dt - last.knockbackX * Math.pow(0.9, dt * 1e3 / 16) : 0;
  const continuous = !!last && dt > 0 && dt < 0.25 && !disabled && !last.disabled && Math.abs(rawVelocity) <= maxSpeed * 1.6 + 80;
  const vx = continuous ? Math.max(-maxSpeed, Math.min(maxSpeed, rawVelocity)) : 0;
  const direction = Math.abs(vx) < 25 ? 0 : vx > 0 ? 1 : -1;
  const observation = {
    time: now,
    x: player.x,
    y: player.y,
    vx,
    direction,
    grounded: player.isGrounded,
    health: player.health,
    attackCooldown: player.attackCooldownRemaining,
    observerCooldown: observer.attackCooldownRemaining,
    observerX: observer.x,
    knockbackX: player.knockbackVelocityX,
    disabled
  };
  if (!continuous) return { ...resetObservation(model), last: observation };
  const decay = Math.pow(0.5, dt * 1e3 / (options?.halfLifeMs ?? 1e4));
  const next = {
    ...model,
    samples: model.samples.filter((s) => now - s.time <= (options?.memoryMs ?? 8e3)),
    last: observation,
    velocityX: vx * 0.8 + model.velocityX * 0.2,
    transitions: model.transitions.map((n) => n * decay),
    jumpCount: model.jumpCount * decay,
    groundedCount: model.groundedCount * decay,
    attackCount: model.attackCount * decay,
    jumpCadenceCount: model.jumpCadenceCount * decay,
    turnCount: model.turnCount * decay,
    reactionCount: model.reactionCount * decay,
    reactionJump: model.reactionJump * decay,
    reactionAway: model.reactionAway * decay
  };
  if (!model.samples.length || now - model.samples[model.samples.length - 1].time >= (options?.sampleIntervalMs ?? 50)) {
    next.samples = [...next.samples, observation].slice(-(options ? 600 : 160));
    next.transitions[(last.direction + 1) * 3 + direction + 1]++;
    if (player.isGrounded) next.groundedCount++;
  }
  if (last.grounded && !player.isGrounded && player.velocityY < -200 && Math.abs(player.knockbackVelocityY) < 50) {
    next.jumpCount++;
    if (model.lastJumpAt !== void 0) {
      const interval = now - model.lastJumpAt;
      if (interval >= 300 && interval <= 5e3) {
        next.jumpInterval = model.jumpCadenceCount ? model.jumpInterval * 0.65 + interval * 0.35 : interval;
        next.jumpCadenceCount++;
      }
    }
    next.lastJumpAt = now;
  }
  if (direction && last.direction && direction !== last.direction) {
    if (model.lastTurnAt !== void 0) {
      const interval = now - model.lastTurnAt;
      if (interval >= 150 && interval <= 5e3) {
        next.turnInterval = model.turnCount ? model.turnInterval * 0.65 + interval * 0.35 : interval;
        next.turnCount++;
      }
    }
    next.lastTurnAt = now;
  }
  if (player.attackCooldownRemaining > last.attackCooldown + 50) {
    if (model.lastAttackAt !== void 0) {
      const interval = now - model.lastAttackAt;
      next.attackInterval = model.attackCount ? model.attackInterval * 0.7 + interval * 0.3 : interval;
      next.attackCount++;
    }
    next.lastAttackAt = now;
  }
  if (observer.attackCooldownRemaining > last.observerCooldown + 50 || player.health < last.health) next.reactionAt = now;
  if (model.reactionAt !== void 0 && now - model.reactionAt >= 200) {
    next.reactionCount++;
    if (!player.isGrounded && player.velocityY < 0) next.reactionJump++;
    next.reactionAway += direction * Math.sign(player.x - observer.x);
    next.reactionAt = void 0;
  }
  return next;
}
function predictOpponent(model, player, time, platforms, now, underAttack = false, path) {
  const confidence = Math.min(1, model.samples.length / 8);
  let vx = player.velocityX * (1 - confidence) + model.velocityX * confidence;
  let x = player.x;
  let y = player.y;
  let vy = player.velocityY;
  let grounded = player.isGrounded;
  let reversed = false;
  const turnIn = model.turnCount >= 2 && model.lastTurnAt !== void 0 && model.turnInterval > 0 ? Math.max(0, (model.turnInterval - (now - model.lastTurnAt)) / 1e3) : Infinity;
  const jumpResponse = underAttack && model.reactionCount >= 3 && model.reactionJump / model.reactionCount > 0.65;
  const jumpIn = model.jumpCadenceCount >= 3 && model.lastJumpAt !== void 0 && model.jumpInterval > 0 ? Math.max(0, (model.jumpInterval - (now - model.lastJumpAt)) / 1e3) : Infinity;
  const retreatResponse = underAttack && model.reactionCount >= 3 && model.reactionAway / model.reactionCount > 0.65;
  let jumped = false;
  for (let elapsed = 0; elapsed < time - 1e-9; elapsed += 1 / 60) {
    const dt = Math.min(1 / 60, time - elapsed);
    if (!reversed && elapsed >= turnIn && vx) {
      vx *= -1;
      reversed = true;
    }
    x = clampPlayerX(x + (vx + player.knockbackVelocityX * Math.pow(0.9, elapsed * 60)) * dt);
    if (retreatResponse && elapsed >= 0.18) vx = Math.sign(player.x - (model.last?.observerX ?? player.x)) * (Math.abs(vx) || playerMoveSpeed(player, now) * confidence);
    if (!jumped && grounded && !player.rootDuration && !player.isStunned && !player.isFrozen && (elapsed >= jumpIn || jumpResponse && elapsed >= 0.18)) {
      grounded = false;
      vy = JUMP_FORCE;
      jumped = true;
    }
    if (player.isFlying) y += player.velocityY * dt;
    else if (!grounded) {
      const next = fallStep({ x, y }, vy, dt, platforms);
      y = next.y;
      vy = next.vy;
      grounded = vy === 0;
    } else if (!platforms.some((p) => Math.abs(y + PLAYER_SIZE - p.y) < 12 && x + PLAYER_SIZE > p.x && x < p.x + p.width)) grounded = false;
    path?.push({ x, y, confidence });
  }
  return { x, y, confidence };
}

// src/hooks/ai/state.ts
var createAILearningSession = () => ({ opponents: { 1: createOpponentModel(), 2: createOpponentModel() } });
var resetAILearningObservations = (session) => ({
  ...session,
  opponents: { 1: resetObservation(session.opponents[1]), 2: resetObservation(session.opponents[2]) }
});
var createAIRoundState = (learning = createAILearningSession()) => ({ learning: resetAILearningObservations(learning), controllers: {} });
var createAIMemory = (player, now) => ({
  goalUntil: 0,
  goalSignature: "",
  strategy: "approach",
  progressX: player.x,
  progressY: player.y,
  progressAt: now,
  bestDistance: Infinity,
  escapeUntil: 0,
  failedJumps: 0,
  wasGrounded: player.isGrounded
});

// src/hooks/ai/forecast.ts
function sampleForecastError(config, random) {
  const draw = (max) => max > 0 && config.horizonMs > 0 ? (random() * 2 - 1) * max : 0;
  return { x: draw(config.positionError), y: draw(config.positionError), time: draw(config.timingErrorMs) / 1e3 };
}
var forecastRatio = (config, seconds) => config.horizonMs > 0 ? Math.min(1, Math.max(0, seconds * 1e3 / config.horizonMs)) : 0;
function forecastTime(config, error, seconds) {
  return Math.max(0, Math.min(config.horizonMs / 1e3, seconds + error.time * forecastRatio(config, seconds)));
}
function forecastPoint(point, config, error, seconds) {
  const ratio = forecastRatio(config, seconds);
  return { ...point, x: point.x + error.x * ratio, y: point.y + error.y * ratio };
}

// src/hooks/ai/coil.ts
function advanceCoilForecast(coils, platforms, now, deltaTime, damage) {
  return coils.filter((coil) => {
    if (coil.health !== void 0) {
      coil.health -= damage?.get(coil.id) ?? 0;
      if (coil.health <= 0) return false;
    }
    if (now - coil.createdAt > coil.duration) return false;
    if (coil.health !== void 0 && coil.maxHealth !== void 0 && now - (coil.lastSelfDamage || coil.createdAt) >= 250) {
      coil.health -= coil.maxHealth * 0.01;
      coil.lastSelfDamage = now;
    }
    stepCoilMotion(coil, platforms, deltaTime);
    return true;
  });
}

// src/hooks/ai/world.ts
var AI_DT = 1 / 60;
var AI_STEPS = 48;
var activeVine = (v, now) => v.hp > 0 && v.destroyedAt === void 0 && now - v.createdAt <= v.duration;
var overlapsPlayer = playerOverlapsRect;
function prepareAIFrame(world, options) {
  const { now } = world;
  const firstDt = Math.max(1e-3, world.deltaTime / 1e3);
  const horizon = options ? Math.max(firstDt, ...Object.values(options.forecasts).map((f) => f.horizonMs / 1e3)) : (AI_STEPS - 1) * AI_DT + firstDt;
  const steps = options ? Math.max(1, 1 + Math.ceil(Math.max(0, horizon - firstDt) / AI_DT - 1e-9)) : AI_STEPS;
  const times = new Float64Array(steps + 1);
  for (let i = 1; i <= steps; i++) times[i] = options ? Math.min(horizon || firstDt, firstDt + (i - 1) * AI_DT) : firstDt + (i - 1) * AI_DT;
  const environmentErrors = /* @__PURE__ */ new Map();
  if (options) {
    for (const entity of [...world.hazardZones, ...world.vineShields, ...world.soulZones]) environmentErrors.set(entity.id, sampleForecastError(options.forecasts.environment, options.random));
    for (const strike of world.lightningStrikes) environmentErrors.set("lightning:" + strike.x + ":" + strike.warningStart, sampleForecastError(options.forecasts.environment, options.random));
    environmentErrors.set("wind", sampleForecastError(options.forecasts.environment, options.random));
  }
  const vines = world.vineShields.filter((v) => activeVine(v, now));
  const zones = world.hazardZones.filter((z) => now - z.createdAt <= z.duration);
  const coilPaths = /* @__PURE__ */ new Map();
  for (const zone of world.hazardZones) if (zone.type === "tesla-coil") {
    const copy = { ...zone }, y = new Float64Array(steps + 1);
    y[0] = copy.y;
    let previousTime = 0;
    const environment = options?.forecasts.environment, error = environmentErrors.get(zone.id);
    for (let step = 1; step <= steps; step++) {
      const time = environment && error ? forecastTime(environment, error, times[step]) : times[step];
      if (!(copy.health !== void 0 && copy.health <= 0) && now + Math.max(0, time - firstDt) * 1e3 - copy.createdAt <= copy.duration) {
        stepCoilMotion(copy, world.platforms, (time - previousTime) * 1e3);
      }
      y[step] = copy.y;
      previousTime = time;
    }
    coilPaths.set(zone.id, y);
  }
  const paths = world.projectiles.filter((p) => now - p.createdAt <= p.lifetime).map((projectile) => {
    const x = new Float64Array(steps + 1), y = new Float64Array(steps + 1);
    x[0] = projectile.x;
    y[0] = projectile.y;
    return { projectile, x, y, returning: new Uint8Array(steps + 1), coilContacts: [], endStep: options ? Math.max(1, Array.from(times).filter((t) => t > 0 && t * 1e3 <= options.forecasts.projectiles.horizonMs + 1e-6).length) : AI_STEPS };
  });
  const errors = options ? paths.map(() => sampleForecastError(options.forecasts.projectiles, options.random)) : [];
  paths.forEach((path, index) => {
    path.forecastError = errors[index];
  });
  const simulatedTimes = paths.map(() => 0);
  const simulated = paths.map((path) => ({ ...path.projectile }));
  const pools = [];
  const destroyedVines = /* @__PURE__ */ new Set();
  let coils = world.hazardZones.filter((zone) => zone.type === "tesla-coil").map((zone) => ({ ...zone }));
  const coilDamage = /* @__PURE__ */ new Map();
  const coilSnapshots = /* @__PURE__ */ new Map();
  for (let step = 1; step <= steps; step++) {
    const t = times[step];
    const dt = times[step] - times[step - 1];
    coilDamage.clear();
    const environment = options?.forecasts.environment;
    const contactCoils = coils.length && (!environment || step === 1 || t * 1e3 <= environment.horizonMs) ? coils.map((coil) => {
      const error = environmentErrors.get(coil.id);
      const point = { ...coil, y: coilPaths.get(coil.id)?.[step - 1] ?? coil.y };
      return environment && error ? forecastPoint(point, environment, error, t) : point;
    }) : [];
    if (contactCoils.length) coilSnapshots.set(step, contactCoils);
    for (let index = 0; index < paths.length; index++) {
      const path = paths[index];
      if (step > path.endStep) continue;
      const previous = { x: path.x[step - 1], y: path.y[step - 1] };
      const sampleTime = options && options.forecasts.projectiles.horizonMs > 0 ? forecastTime(options.forecasts.projectiles, errors[index], t) : options ? 0 : t;
      const motionDt = options ? sampleTime - simulatedTimes[index] : dt;
      const target = world.players[simulated[index].ownerId === 1 ? 1 : 0];
      const sampleNow = now + Math.max(0, sampleTime - firstDt) * 1e3;
      const p = stepProjectileMotion(
        simulated[index],
        world.players[simulated[index].ownerId - 1],
        sampleNow,
        motionDt,
        { x: target.x + target.velocityX * sampleTime, y: target.y + target.velocityY * sampleTime, isInvisible: target.isInvisible }
      );
      simulatedTimes[index] = sampleTime;
      const projected = options ? forecastPoint(p, options.forecasts.projectiles, errors[index], t) : p;
      path.x[step] = projected.x;
      path.y[step] = projected.y;
      path.returning[step] = p.returnPhase === "returning" ? 1 : 0;
      if (sampleNow - p.createdAt > p.lifetime) {
        path.endStep = step - 1;
        continue;
      }
      const targetPosition = {
        x: target.x + target.velocityX * t,
        y: target.y + target.velocityY * t,
        width: PLAYER_SIZE,
        height: PLAYER_SIZE
      };
      const bodyTime = p.type === "bat" && (p.returnPhase === "returning" ? p.hasHitReturn : p.hasHitForward) ? Infinity : getProjectileCollisionTime(projected, previous, targetPosition) ?? Infinity;
      const bodyBlockTime = projectilePierces(p, "player") ? Infinity : bodyTime;
      const swordTime = world.attackHitboxes.reduce((first, hitbox) => hitbox.ownerId !== p.ownerId && hitbox.canDeflectProjectiles && sampleNow - hitbox.createdAt <= hitbox.duration ? Math.min(first, getProjectileCollisionTime(projected, previous, hitbox) ?? Infinity) : first, Infinity);
      const surface = p.hasGravity && p.type !== "meteor" ? world.platforms.find((platform) => checkProjectileCollision(projected, previous, platform)) : void 0;
      let vine, vineTime = Infinity;
      if (!surface) for (const candidate of vines) {
        const forecast = options?.forecasts.environment;
        if (forecast && step > 1 && t * 1e3 > forecast.horizonMs) continue;
        const error = environmentErrors.get(candidate.id);
        const at = forecast && error ? forecastTime(forecast, error, t) : t;
        if (destroyedVines.has(candidate.id) || now + at * 1e3 - candidate.createdAt > candidate.duration) continue;
        const obstacle = forecast && error ? forecastPoint(candidate, forecast, error, t) : candidate;
        const contact = getProjectileCollisionTime(projected, previous, obstacle);
        if (contact !== null && contact < vineTime && contact < Math.min(bodyBlockTime, swordTime)) {
          vine = candidate;
          vineTime = contact;
        }
      }
      const outside = projected.x < -50 || projected.x > ARENA.width + 50 || projected.y > ARENA.height;
      if (vine) destroyedVines.add(vine.id);
      if (surface || vine || outside) {
        const terminal = !!surface || outside || !vine || !projectilePierces(p, "vine");
        if (terminal) path.endStep = step;
        const impact = projectileImpactZone(p);
        if (impact && (vine || surface || outside)) {
          const contact = vine ? vineTime : surface ? getProjectileCollisionTime(projected, previous, surface) ?? 1 : 1;
          const impactX = previous.x + (projected.x - previous.x) * contact + p.width / 2;
          const impactY = surface ? surface.y : previous.y + (projected.y - previous.y) * contact + p.height / 2;
          const size = impact.type === "blizzard" ? POOL_SIZE.blizzard : impact.isNapalm ? Math.max(p.explosionRadius, p.width / 2, p.height / 2) * 2 : POOL_SIZE[impact.type];
          let x = impactX - size / 2;
          if (surface && impact.type === "toxic-pool") x = Math.max(surface.x, Math.min(x, surface.x + surface.width - size));
          pools.push({
            ownerId: p.ownerId,
            x,
            y: impactY - size / 2,
            width: size,
            height: size,
            impactTime: t,
            damage: impact.damage,
            duration: impact.duration,
            sourceProjectileId: p.id
          });
        }
        if (terminal) continue;
      }
      const coilCandidate = contactCoils.length ? findProjectileCoilContact(projected, contactCoils, previous) : void 0;
      const coilTime = coilCandidate ? getProjectileCollisionTime(projected, previous, coilCandidate) ?? Infinity : Infinity;
      const coil = coilTime < Math.min(bodyBlockTime, swordTime, vineTime) ? coilCandidate : void 0;
      if (coil) {
        path.coilContacts.push({ coilId: coil.id, step, rawDamage: p.damage });
        coilDamage.set(coil.id, (coilDamage.get(coil.id) ?? 0) + p.damage);
        const impact = projectileImpactZone(p);
        if (impact) {
          const size = impact.type === "blizzard" ? POOL_SIZE.blizzard : impact.isNapalm ? Math.max(p.explosionRadius, p.width / 2, p.height / 2) * 2 : POOL_SIZE[impact.type];
          const contact = getProjectileCollisionTime(projected, previous, coil) ?? 1;
          const impactX = previous.x + (projected.x - previous.x) * contact + p.width / 2;
          const impactY = previous.y + (projected.y - previous.y) * contact + p.height / 2;
          pools.push({
            ownerId: p.ownerId,
            x: impactX - size / 2,
            y: impactY - size / 2,
            width: size,
            height: size,
            impactTime: t,
            damage: impact.damage,
            duration: impact.duration,
            sourceProjectileId: p.id
          });
        }
        if (projectilePierces(p, "coil")) p.hitCoilIds = [...p.hitCoilIds ?? [], coil.id];
        else path.endStep = step - 1;
      }
    }
    if (coils.length) coils = advanceCoilForecast(coils, world.platforms, now + Math.max(0, t - firstDt) * 1e3, dt * 1e3, coilDamage);
  }
  return {
    world,
    paths,
    pools,
    vines,
    zones,
    steps,
    times,
    forecasts: options?.forecasts,
    environmentErrors,
    coilPaths,
    coilSnapshots,
    opponentError: options ? sampleForecastError(options.forecasts.opponent, options.random) : void 0,
    souls: world.soulZones.filter((z) => now - z.createdAt <= z.duration),
    hitboxes: world.attackHitboxes.filter((h) => now - h.createdAt <= h.duration),
    signature: `${world.mapId}:${world.sandstormActive}:${world.sandstormDirection}:${zones.map((z) => z.id).join(",")}:${vines.map((v) => v.id).join(",")}:${world.soulZones.map((z) => z.id).join(",")}:${world.lightningStrikes.filter((s) => !s.struck).map((s) => s.warningStart).join(",")}`
  };
}

// src/hooks/ai/hunter.ts
function hunterSpacing(player) {
  const launches = basicProjectileLaunches(player, player.character.attackDamage);
  const envelope = launches.reduce((range, pellet) => {
    const shape = projectileProperties(pellet.type);
    const time = Math.min(shape.lifetime / 1e3, pellet.velocityY === 0 ? Infinity : (PLAYER_SIZE + shape.height) / 2 / Math.abs(pellet.velocityY));
    return Math.min(range, time * Math.abs(pellet.velocityX) + PLAYER_SIZE / 2 + shape.width / 2);
  }, 380);
  return Math.max(100, Math.floor(envelope / 10) * 10);
}
function hunterScatter(frame, owner, opponent, origin, targetAt, leadMs = 0) {
  const outcome = { hits: 0, damage: 0, vines: 0, blocked: 0 };
  const ticked = { ...owner, facingRight: origin.facingRight };
  stepPlayerMobilityBuffs(ticked, frame.world.deltaTime + leadMs);
  ticked.hunterFocusedDuration = Math.max(0, (ticked.hunterFocusedDuration ?? 0) - frame.world.deltaTime - leadMs);
  const damage = owner.character.attackDamage * (1 + ticked.damageBoost - (owner.isHacked ? 0.2 : 0)) * (frame.world.isOvertime ? 2 : 1);
  const shots = basicProjectileLaunches(ticked, damage).map((launch) => {
    const shape = projectileProperties(launch.type);
    return {
      ...launch,
      ...shape,
      x: origin.x + PLAYER_SIZE / 2 - shape.width / 2,
      y: origin.y + PLAYER_SIZE / 2 - shape.height / 2,
      active: true
    };
  });
  const destroyed = /* @__PURE__ */ new Set();
  let remainingHealth = opponent.health;
  let frozen = opponent.isFrozen;
  const first = frame.times[1];
  for (let step = 1; step <= frame.steps && shots.some((shot) => shot.active); step++) {
    const elapsed = frame.times[step] + leadMs / 1e3, timeMs = Math.max(0, elapsed - first) * 1e3;
    if (frame.forecasts && (step > 1 || leadMs > 0) && (elapsed * 1e3 > frame.forecasts.opponent.horizonMs + 1e-6 || elapsed * 1e3 > frame.forecasts.projectiles.horizonMs + 1e-6)) break;
    const dt = frame.times[step] - frame.times[step - 1], now = frame.world.now + timeMs;
    const target = { ...targetAt(elapsed), width: PLAYER_SIZE, height: PLAYER_SIZE };
    for (const shot of shots) {
      if (!shot.active || timeMs - leadMs > shot.lifetime) {
        shot.active = false;
        continue;
      }
      const before = { x: shot.x, y: shot.y };
      shot.x += shot.velocityX * dt;
      shot.y += shot.velocityY * dt;
      const body = getProjectileCollisionTime(shot, before, target) ?? Infinity;
      const sword = frame.hitboxes.reduce((first2, box) => box.ownerId !== owner.id && box.canDeflectProjectiles && now - box.createdAt <= box.duration ? Math.min(first2, getProjectileCollisionTime(shot, before, box) ?? Infinity) : first2, Infinity);
      let vineTime = Infinity, vineId;
      if (frame.world.mapId === "jungle" && (!frame.forecasts || step === 1 || elapsed * 1e3 <= frame.forecasts.environment.horizonMs)) {
        for (const vine of frame.vines) if (!destroyed.has(vine.id) && now - vine.createdAt <= vine.duration) {
          const contact = getProjectileCollisionTime(shot, before, vine) ?? Infinity;
          if (contact < vineTime) {
            vineTime = contact;
            vineId = vine.id;
          }
        }
      }
      const snapshotStep = leadMs > 0 ? frame.times.findIndex((time) => time >= elapsed - 1e-9) : step;
      const coilTime = (frame.coilSnapshots.get(snapshotStep) ?? []).reduce((first2, coil) => coil.ownerId !== owner.id ? Math.min(first2, getProjectileCollisionTime(shot, before, coil) ?? Infinity) : first2, Infinity);
      if (Math.min(vineTime, coilTime) < Math.min(body, sword)) {
        if (vineTime <= coilTime && vineId) {
          destroyed.add(vineId);
          outcome.vines++;
        } else outcome.blocked++;
        shot.active = false;
      } else if (sword < body) {
        outcome.blocked++;
        shot.active = false;
      } else if (body < Infinity) {
        shot.active = false;
        if (opponent.isInvulnerable || opponent.isEvading || opponent.dodgesRemaining > 0 || shieldFacesX({
          x: target.x,
          facingRight: opponent.facingRight,
          isShielding: opponent.isShielding
        }, before.x + shot.width / 2)) {
          outcome.blocked++;
          continue;
        }
        const dealt = shot.damage * (remainingHealth <= opponent.maxHealth * 0.5 ? 1.15 : 1) * (opponent.isMarked && opponent.markOwnerId === owner.id && (opponent.markDuration <= 0 || opponent.markDuration > elapsed * 1e3) ? 1.25 : 1) * (frozen && (opponent.frozenDuration <= 0 || opponent.frozenDuration > elapsed * 1e3) ? 1.25 : 1) * Math.max(0, 1 - opponent.damageReduction);
        frozen = false;
        outcome.hits++;
        outcome.damage += dealt;
        remainingHealth -= dealt;
      }
    }
  }
  return outcome;
}

// src/hooks/ai/navigation.ts
var isMelee = (id) => id === "gladiator" || id === "ninja" || id === "reaper";
var support = (point, platforms) => platforms.find((p) => Math.abs(point.y + PLAYER_SIZE - p.y) < 12 && point.x + PLAYER_SIZE > p.x && point.x < p.x + p.width);
function hazardRisk(point, zone) {
  if (zone.type === "tesla-coil") {
    const distance = Math.hypot(point.x + PLAYER_SIZE / 2 - zone.x - zone.width / 2, point.y + PLAYER_SIZE / 2 - zone.y - zone.height / 2);
    const nearExplosion = (zone.health ?? 240) < (zone.maxHealth ?? 240) * 0.08;
    return distance < (nearExplosion ? 165 : zone.attackRange ?? 225) + 12 ? nearExplosion ? 320 : 180 : 0;
  }
  if (!overlapsPlayer(point, zone, 8)) return 0;
  return zone.isNapalm ? Math.max(120, zone.damage * 1e3 / zone.tickRate * 12) : zone.type === "packet-block-zone" ? 65 : zone.type === "bear-trap" ? 180 : zone.type === "blizzard" ? 160 : 120;
}
var graphCache = /* @__PURE__ */ new WeakMap();
function minimumSpeed(from, to) {
  const discriminant = JUMP_FORCE * JUMP_FORCE - 2 * GRAVITY * (from.y + PLAYER_SIZE - to.y);
  if (discriminant < 0) return Infinity;
  const flightTime = (-JUMP_FORCE + Math.sqrt(discriminant)) / GRAVITY;
  const gap = Math.max(to.x + 8 - from.x - PLAYER_SIZE, from.x - (to.x + to.width - 8), 0);
  return gap / (flightTime * 0.9);
}
function graph(platforms) {
  let result = graphCache.get(platforms);
  if (!result) {
    result = new Map(platforms.map((from) => [from.id, platforms.filter((to) => to !== from).map((platform) => ({
      platform,
      minimumSpeed: minimumSpeed({ x: from.x + from.width / 2 - PLAYER_SIZE / 2, y: from.y - PLAYER_SIZE }, platform)
    }))]));
    graphCache.set(platforms, result);
  }
  return result;
}
function navigationGoal(player, target, frame, preferred, avoid) {
  const { platforms, mapId, now } = frame.world;
  const safe = platforms.filter((p) => mapId !== "volcano" || p.id !== "ground");
  const current = support(player, safe), destination = support(target, safe);
  const dx = target.x - player.x;
  const basic = { x: Math.abs(Math.abs(dx) - preferred) < 20 ? player.x : clampPlayerX(target.x - (dx >= 0 ? 1 : -1) * preferred), y: target.y };
  if (player.isFlying && player.invulnerableDuration > 900) return { ...target };
  if (current && mapId === "volcano" && target.y + PLAYER_SIZE >= 470) return { x: current.x + current.width / 2 - PLAYER_SIZE / 2, y: current.y - PLAYER_SIZE };
  if (current && destination?.id === current.id && Math.abs(player.y - target.y) < 65) {
    return { x: Math.max(current.x + 4, Math.min(current.x + current.width - PLAYER_SIZE - 4, basic.x)), y: basic.y };
  }
  if (Math.abs(player.y - target.y) < 65 && mapId !== "volcano") return basic;
  const speed = playerMoveSpeed(player, now);
  const queue = [];
  const visited = new Set(current ? [current.id] : []);
  for (const p of safe) {
    if (!visited.has(p.id) && p.id !== avoid && minimumSpeed(player, p) <= speed) {
      queue.push({ platform: p, first: p, cost: 0 });
      visited.add(p.id);
    }
  }
  let best, score = Infinity;
  const geometry = graph(platforms);
  for (let i = 0; i < queue.length; i++) {
    const { platform, first, cost } = queue[i];
    const center = { x: platform.x + platform.width / 2 - PLAYER_SIZE / 2, y: platform.y - PLAYER_SIZE };
    const risk = frame.zones.reduce((sum, z) => sum + (z.ownerId !== player.id ? hazardRisk(center, z) : 0), 0);
    const distance = Math.abs(center.y - target.y) * 2 + Math.abs(center.x - target.x) * 0.2 + cost + risk;
    if (distance < score) {
      score = distance;
      best = first;
    }
    if (platform.id === destination?.id && !risk) {
      best = first;
      break;
    }
    for (const edge of geometry.get(platform.id) ?? []) {
      if (!visited.has(edge.platform.id) && edge.platform.id !== avoid && (mapId !== "volcano" || edge.platform.id !== "ground") && edge.minimumSpeed <= speed) {
        visited.add(edge.platform.id);
        queue.push({ platform: edge.platform, first, cost: cost + 8 + risk * 0.1 });
      }
    }
  }
  if (best) return { x: best.x + best.width / 2 - PLAYER_SIZE / 2, y: best.y - PLAYER_SIZE };
  if (mapId === "volcano" && safe.length) {
    const nearest = safe.reduce((a, b) => Math.abs(a.x + a.width / 2 - player.x) + Math.abs(a.y - player.y) < Math.abs(b.x + b.width / 2 - player.x) + Math.abs(b.y - player.y) ? a : b);
    return { x: nearest.x + nearest.width / 2 - PLAYER_SIZE / 2, y: nearest.y - PLAYER_SIZE };
  }
  return basic;
}
function zoneGoal(player, zone, frame) {
  const surfaces = frame.world.platforms.filter((p) => (frame.world.mapId !== "volcano" || p.id !== "ground") && p.y > zone.y && p.y - PLAYER_SIZE < zone.y + zone.height && p.x < zone.x + zone.width && p.x + p.width > zone.x);
  if (!surfaces.length) return void 0;
  const platform = surfaces.reduce((a, b) => Math.abs(a.y - player.y - PLAYER_SIZE) < Math.abs(b.y - player.y - PLAYER_SIZE) ? a : b);
  return { x: clampPlayerX(Math.max(platform.x, Math.min(platform.x + platform.width - PLAYER_SIZE, zone.x + zone.width / 2 - PLAYER_SIZE / 2))), y: platform.y - PLAYER_SIZE };
}
function selectGoal(player, opponent, frame, previous, characterWeight = 1, traits = NEUTRAL_AI_TRAITS) {
  const { now, mapId, roundTimeRemaining } = frame.world;
  const memory = { ...previous ?? createAIMemory(player, now) };
  const character = player.character;
  const distance = Math.hypot(player.x - opponent.x, player.y - opponent.y);
  const low = player.health < player.maxHealth * 0.35 * traits.recovery;
  const winningClock = roundTimeRemaining < 12 && player.health > opponent.health + 5;
  const geometry = basicMeleeGeometry({ ...player, facingRight: opponent.x >= player.x });
  const damageFloor = character.attackDamage * Math.min(1, Math.max(0, 1 + player.damageBoost)) * Math.max(0, 1 - opponent.damageReduction);
  const healthCeiling = opponent.health + 1 + (opponent.regenDuration > 0 ? Math.max(0, opponent.healthRegen) : 0) * frame.world.deltaTime / 1e3;
  const selfSupport = mapId === "volcano" ? support(player, frame.world.platforms) : void 0;
  const enemySupport = mapId === "volcano" ? support(opponent, frame.world.platforms) : void 0;
  const finishWindow = characterWeight >= 0.5 && traits.aggression > 0 && geometry && (mapId !== "volcano" || selfSupport && selfSupport.id !== "ground" && enemySupport && enemySupport.id !== "ground") && player.attackCooldownRemaining <= frame.world.deltaTime && !player.isStunned && !player.isFrozen && !opponent.isInvulnerable && !opponent.isEvading && !opponent.dodgesRemaining && !opponent.isChargingSkill && damageFloor >= healthCeiling && overlapsPlayer(opponent, geometry) && !shieldFacesX(opponent, geometry.sourceX) && opponent.attackCooldownRemaining > geometry.duration + frame.world.deltaTime && (opponent.skillCooldownRemaining > geometry.duration + frame.world.deltaTime || opponent.mana < opponent.character.skill.manaCost) && opponent.mana < opponent.character.ultimate.manaCost && !frame.paths.some((path) => path.projectile.ownerId !== player.id) && !frame.hitboxes.some((hitbox) => hitbox.ownerId !== player.id) && !frame.zones.some((zone) => zone.ownerId !== player.id) && !frame.world.lightningStrikes.some((strike) => !strike.struck);
  let strategy = (low || winningClock) && !finishWindow || opponent.isInvulnerable ? "kite" : distance < character.attackRange ? "pressure" : "approach";
  let preferred = isMelee(character.id) ? character.attackRange * 0.65 : character.id === "hunter" ? player.hunterFocusedDuration ? 240 : 180 : low ? 340 : 270;
  const genericPreferred = isMelee(character.id) ? character.attackRange * 0.65 : low ? 340 : 270;
  if (character.id === "rocketeer") preferred = low ? 360 : 300;
  if (characterWeight >= 0.5 && character.id === "hunter") preferred = Math.max(low ? 240 : 0, hunterSpacing(player));
  if (characterWeight >= 0.5 && character.id === "rocketeer" && player.attackCooldownRemaining > 400)
    preferred = Math.max(preferred, 360);
  if (strategy === "kite") preferred = Math.max(330, preferred);
  if (opponent.isFrozen || opponent.rootDuration > 0 || opponent.isStunned) {
    strategy = "pressure";
    preferred *= 0.8;
  }
  if (character.id === "ice-mage" && opponent.freezeGauge >= 3) {
    strategy = "pressure";
    preferred = 210;
  }
  const matchup = matchupTactics(player, opponent, frame, preferred, strategy);
  preferred = characterWeight === 1 ? matchup.preferred : genericPreferred + (matchup.preferred - genericPreferred) * characterWeight;
  if (characterWeight >= 0.5) strategy = matchup.strategy;
  preferred *= traits.spacing;
  const enemyMelee = basicMeleeGeometry(opponent);
  const recoverySpacing = characterWeight >= 0.5 && traits.defense > 0 && isMelee(character.id) && enemyMelee && player.attackCooldownRemaining > Math.max(
    opponent.attackCooldownRemaining,
    opponent.isStunned ? opponent.stunDuration : 0,
    opponent.isFrozen ? opponent.frozenDuration : 0
  ) + frame.world.deltaTime;
  if (recoverySpacing) {
    const enemyReach = Math.max(opponent.x + PLAYER_SIZE - enemyMelee.x, enemyMelee.x + enemyMelee.width - opponent.x);
    preferred = Math.max(preferred, enemyReach + playerMoveSpeed(player, now) * frame.world.deltaTime / 1e3);
  }
  let target = matchup.flank && characterWeight >= 0.5 ? matchup.flank : opponent;
  let direct = false;
  const zoneRisk = (p) => frame.zones.reduce((r, z) => r + (z.ownerId !== player.id ? hazardRisk(p, z) : 0), 0);
  if (traits.recovery > 0 && (low || player.mana < character.skill.manaCost * traits.recovery)) {
    const recovery = frame.souls.map((zone) => ({ zone, goal: zoneGoal(player, zone, frame) })).filter(({ zone, goal: goal2 }) => goal2 && now + 800 - zone.createdAt < zone.duration && zoneRisk(goal2) < 60).sort((a, b) => Math.hypot(a.goal.x - player.x, a.goal.y - player.y) - Math.hypot(b.goal.x - player.x, b.goal.y - player.y))[0];
    if (recovery?.goal && !(opponent.isInvulnerable && Math.hypot(recovery.goal.x - opponent.x, recovery.goal.y - opponent.y) < 150)) {
      strategy = "recover";
      target = recovery.goal;
      preferred = 0;
    }
  }
  if (characterWeight >= 0.5 && character.id === "hacker" && strategy !== "recover" && strategy !== "flank") {
    const own = frame.zones.find((z) => z.type === "packet-block-zone" && z.ownerId === player.id && now + 400 - z.createdAt < z.duration);
    const position = own && zoneGoal(player, own, frame);
    if (position && zoneRisk(position) < 60 && Math.abs(position.y - opponent.y) < 80 && Math.abs(position.x - opponent.x) < character.attackRange) {
      target = position;
      preferred = 0;
    }
  }
  if (characterWeight >= 0.5 && character.id === "reaper" && !player.isFlying) {
    const bat = frame.paths.find((p) => p.projectile.ownerId === player.id && p.projectile.type === "bat");
    if (bat && (bat.projectile.returnPhase === "returning" || now - bat.projectile.createdAt > bat.projectile.lifetime * 0.25)) {
      if (bat.projectile.returnPhase === "returning" && (bat.projectile.damageAccumulated > 0 || bat.projectile.hasHitReturn)) {
        const step = Math.min(bat.endStep, 18);
        const catchPoint = { x: clampPlayerX(bat.x[step] + bat.projectile.width / 2 - PLAYER_SIZE / 2), y: Math.min(FLOOR_Y, bat.y[step] + bat.projectile.height / 2 - PLAYER_SIZE / 2) };
        if (zoneRisk(catchPoint) < 60) {
          target = catchPoint;
          preferred = 0;
        }
      } else {
        target = { x: clampPlayerX(opponent.x + Math.sign(opponent.x - bat.projectile.x) * 100), y: opponent.y };
        preferred = 0;
      }
    }
  }
  if (player.isFlying && player.invulnerableDuration <= 900) {
    const platforms = frame.world.platforms.filter((p2) => mapId !== "volcano" || p2.id !== "ground");
    const p = platforms.reduce((a, b) => Math.hypot(a.x + a.width / 2 - player.x, a.y - PLAYER_SIZE - player.y) < Math.hypot(b.x + b.width / 2 - player.x, b.y - PLAYER_SIZE - player.y) ? a : b);
    target = { x: p.x + p.width / 2 - PLAYER_SIZE / 2, y: p.y - PLAYER_SIZE };
    preferred = 0;
    direct = true;
  }
  if (!isMelee(character.id) && !player.isFlying && strategy !== "recover" && (player.x < ARENA.padding + 45 || player.x > ARENA.width - ARENA.padding - PLAYER_SIZE - 45) && Math.abs(player.x - opponent.x) < preferred + 60 && now >= memory.escapeUntil) {
    memory.escapeUntil = now + 650;
    memory.goal = navigationGoal(player, { x: clampPlayerX(player.x + (player.x < ARENA.width / 2 ? 220 : -220)), y: player.y }, frame, 0);
  }
  const danger = zoneRisk(player) > 0 || frame.world.lightningStrikes.some((s) => !s.struck && now - s.warningStart > 800 && Math.abs(player.x + PLAYER_SIZE / 2 - s.x) < 60);
  const escapeDanger = memory.goal && (zoneRisk(memory.goal) > 0 || frame.world.lightningStrikes.some((s) => !s.struck && now - s.warningStart > 800 && Math.abs(memory.goal.x + PLAYER_SIZE / 2 - s.x) < 60));
  if (escapeDanger) {
    memory.escapeUntil = now;
    memory.goalUntil = 0;
  }
  const signature = `${frame.signature}:${strategy}:${Math.round(target.x / 50)}:${Math.round(target.y / 40)}:${support(player, frame.world.platforms)?.id}:${player.isFlying}:${player.rootDuration > 0}:${player.isSlowed}:${player.freezeGauge}:${opponent.isShielding}:${opponent.facingRight}:${opponent.isChargingSkill}:${opponent.archerBurstRemaining > 0}:${opponent.napalmDuration > 0}:${!!recoverySpacing}`;
  const reuse = memory.goal && now < memory.goalUntil && memory.goalSignature === signature && !danger;
  let goal = reuse ? memory.goal : direct ? target : navigationGoal(player, target, frame, preferred, memory.failedPlatform);
  const remaining = Math.hypot(player.x - goal.x, player.y - goal.y);
  const immobilized = player.isStunned || player.isFrozen || player.rootDuration > 0;
  if (immobilized || remaining < 35 || memory.goalSignature !== signature || remaining < memory.bestDistance - 24) {
    memory.progressAt = now;
    memory.progressX = player.x;
    memory.progressY = player.y;
    memory.bestDistance = remaining;
  }
  if (memory.wasGrounded && !player.isGrounded) memory.jumpOrigin = { x: player.x, y: player.y };
  if (!memory.wasGrounded && player.isGrounded && memory.jumpOrigin) {
    if (Math.hypot(player.x - memory.jumpOrigin.x, player.y - memory.jumpOrigin.y) < 45 && remaining > 60) memory.failedJumps++;
    else memory.failedJumps = 0;
    memory.jumpOrigin = void 0;
  }
  if (!immobilized && (remaining > 45 && now - memory.progressAt >= 1200 || memory.failedJumps >= 2)) {
    memory.escapeUntil = now + 600;
    memory.failedPlatform = support(goal, frame.world.platforms)?.id;
    memory.failedJumps = 0;
    memory.progressAt = now;
    memory.bestDistance = Infinity;
    const inward = player.x < ARENA.width / 2 ? 1 : -1;
    goal = navigationGoal(player, { x: clampPlayerX(player.x + inward * 180), y: FLOOR_Y }, frame, 0, memory.failedPlatform);
    memory.goal = goal;
  }
  if (now < memory.escapeUntil && !immobilized) {
    strategy = "escape";
    goal = memory.goal ?? goal;
  } else if (now >= memory.escapeUntil + 1500) memory.failedPlatform = void 0;
  memory.wasGrounded = player.isGrounded;
  memory.goal = goal;
  if (!reuse) memory.goalUntil = now + 200;
  memory.goalSignature = signature;
  memory.strategy = strategy;
  return { goal, memory, preferred, strategy };
}

// src/hooks/ai/rocketeer.ts
function rocketeerShot(frame, player, opponent, targetAt, homing, facing, allowLongRange = false, leadMs) {
  if (opponent.isInvisible || !allowLongRange && Math.hypot(opponent.x - player.x, opponent.y - player.y) > player.character.attackRange) return null;
  const speed = homing ? HOMING_ROCKET_SPEED : ROCKET_SPEED;
  const shot = {
    id: "predicted-rocket",
    type: homing ? "homing-rocket" : "rocket",
    ownerId: player.id,
    x: player.x + PLAYER_SIZE / 2 - ROCKET_WIDTH / 2,
    y: player.y + PLAYER_SIZE / 2 - ROCKET_HEIGHT / 2,
    width: ROCKET_WIDTH,
    height: ROCKET_HEIGHT,
    velocityX: facing * speed,
    velocityY: 0,
    damage: player.character.attackDamage,
    initialSpeed: speed,
    flightTimeMs: 0,
    hasGravity: false,
    gravity: 0,
    isExplosive: true,
    explosionRadius: ROCKET_EXPLOSION_RADIUS,
    createdAt: frame.world.now,
    lifetime: 3e3,
    isPoisonous: false,
    poisonDuration: 0,
    slowAmount: 0,
    slowDuration: 0,
    stunDuration: 0,
    knockback: 0,
    createsFirePool: false,
    firePoolDuration: 0,
    canBeDeflected: true,
    isReturning: false,
    damageAccumulated: 0,
    lastHitTime: {}
  };
  let coils = frame.world.hazardZones.filter((zone) => zone.type === "tesla-coil").map((zone) => ({ ...zone }));
  const firstDt = Math.max(1e-3, frame.world.deltaTime / 1e3);
  const lead = (leadMs ?? 0) / 1e3;
  if (lead > 0) {
    const at = Array.from(frame.times).findIndex((time) => time >= lead + firstDt);
    coils = (frame.coilSnapshots.get(at) ?? []).map((coil) => ({ ...coil }));
  }
  const permittedHorizon = leadMs === void 0 ? shot.lifetime / 1e3 : Math.min(
    shot.lifetime / 1e3,
    (frame.forecasts?.opponent.horizonMs ?? shot.lifetime) / 1e3 - lead,
    (frame.forecasts?.projectiles.horizonMs ?? shot.lifetime) / 1e3 - lead,
    (frame.forecasts?.environment.horizonMs ?? shot.lifetime) / 1e3 - lead
  );
  const horizon = leadMs === 0 ? Math.max(firstDt, permittedHorizon) : permittedHorizon;
  for (let time = firstDt; time <= horizon; time += AI_DT) {
    const dt = time === firstDt ? firstDt : AI_DT;
    const now = frame.world.now + (lead + time - firstDt) * 1e3;
    const before = { x: shot.x, y: shot.y };
    const target = { ...targetAt(time + lead), isInvisible: opponent.isInvisible };
    stepProjectileMotion(shot, player, now, dt, target);
    const body = getProjectileCollisionTime(shot, before, { ...target, width: PLAYER_SIZE, height: PLAYER_SIZE });
    const sword = frame.hitboxes.reduce((first, h) => h.ownerId === opponent.id && h.canDeflectProjectiles && now - h.createdAt <= h.duration ? Math.min(first, getProjectileCollisionTime(shot, before, h) ?? Infinity) : first, Infinity);
    const vineTime = frame.world.mapId === "jungle" ? frame.vines.reduce((first, vine) => now - vine.createdAt <= vine.duration ? Math.min(first, getProjectileCollisionTime(shot, before, vine) ?? Infinity) : first, Infinity) : Infinity;
    const coil = findProjectileCoilContact(shot, coils, before);
    const coilTime = coil ? getProjectileCollisionTime(shot, before, coil) ?? Infinity : Infinity;
    if (Math.min(vineTime, coilTime) < Math.min(body ?? Infinity, sword))
      return vineTime <= coilTime ? "vine" : "coil";
    if (sword < (body ?? Infinity)) return null;
    if (body !== null) {
      return shieldFacesX({ ...opponent, ...target }, before.x + shot.width / 2) ? null : "target";
    }
    if (shot.x + shot.width < 0 || shot.x > ARENA.width || shot.y + shot.height < 0 || shot.y > ARENA.height) return null;
    if (coils.length) coils = advanceCoilForecast(coils, frame.world.platforms, now, dt * 1e3);
  }
  return null;
}

// src/hooks/ai/actionStart.ts
function predictActionStart(world, player, input, skill) {
  const next = { ...player }, dt = world.deltaTime, now = world.now;
  const opponent = world.players[player.id === 1 ? 1 : 0];
  const effective = player.isHacked ? { left: input.right, right: input.left, jump: input.down, down: input.jump } : input;
  stepPlayerSlowAndRoot(next, dt);
  stepPlayerCrowdControl(next, opponent, world.hazardZones, now, dt);
  stepPlayerMobilityBuffs(next, dt);
  const silenced = next.silenceDuration - dt > 0;
  const inPacketBlock = () => world.hazardZones.some((z) => z.type === "packet-block-zone" && z.ownerId !== next.id && playerOverlapsRect(next, z));
  if (next.character?.id === "scientist" && (silenced || inPacketBlock())) next.isChargingSkill = false;
  if (next.character?.id === "gladiator" && !next.isStunned && !next.isFrozen) {
    const mageDuration = Math.max(0, next.mageUltimateDuration - dt);
    const regen = next.character.manaRegen / 100 * dt / 1e3 * next.maxMana * (world.isOvertime ? 2 : 1) * (mageDuration > 0 ? 1.67 : 1);
    next.isShielding = skill && Math.min(next.maxMana, next.mana + regen) >= 5;
  }
  stepPlayerForces(next, dt);
  const inBlizzard = world.hazardZones.some((z) => z.type === "blizzard" && z.ownerId !== next.id && playerOverlapsRect(next, z));
  stepPlayerMovement(next, effective, world.platforms, !next.isStunned && !next.isFrozen && inBlizzard, now, dt);
  const {
    x,
    y,
    facingRight,
    velocityX,
    velocityY,
    knockbackVelocityX,
    knockbackVelocityY,
    isGrounded,
    isJumping,
    lastGroundedTime,
    isStunned,
    isFrozen,
    isShielding
  } = next;
  return {
    x,
    y,
    facingRight,
    velocityX,
    velocityY,
    knockbackVelocityX,
    knockbackVelocityY,
    isGrounded,
    isJumping,
    lastGroundedTime,
    isStunned,
    isFrozen,
    isShielding
  };
}

// src/hooks/ai/scientist.ts
function scientistFlask(frame, launch, opponent, targetAt, allowLongRange = false) {
  if (!allowLongRange && Math.abs(opponent.x - launch.x) > launch.character.attackRange + PLAYER_SIZE / 2) return null;
  const spec = basicProjectileLaunches(launch, 0)[0];
  if (!spec || spec.type !== "flask") return null;
  const properties = projectileProperties(spec.type);
  const shot = {
    ...properties,
    ...spec,
    id: "prospective-flask",
    ownerId: launch.id,
    x: launch.x + PLAYER_SIZE / 2 - properties.width / 2,
    y: launch.y + PLAYER_SIZE / 2 - properties.height / 2,
    createdAt: frame.world.now,
    lastHitTime: {}
  };
  const coils = frame.world.hazardZones.filter((zone) => zone.type === "tesla-coil").map((zone) => ({ ...zone }));
  const horizon = Math.min(shot.lifetime / 1e3, frame.forecasts?.projectiles.horizonMs !== void 0 ? frame.forecasts.projectiles.horizonMs / 1e3 : shot.lifetime / 1e3);
  const firstDt = Math.max(1e-3, frame.world.deltaTime / 1e3);
  const usefulPool = (x, y, time2) => {
    const size = POOL_SIZE["toxic-pool"], pool = { x, y, width: size, height: size };
    const until = Math.min(horizon, time2 + shot.firePoolDuration / 1e3, frame.forecasts?.opponent.horizonMs !== void 0 ? frame.forecasts.opponent.horizonMs / 1e3 : horizon);
    for (let at = time2; at <= until + 1e-9; at += 0.1) if (playerOverlapsRect(targetAt(at), pool)) return true;
    return false;
  };
  let time = 0;
  while (time < Math.max(firstDt, horizon) - 1e-9) {
    const dt = time === 0 ? firstDt : Math.min(AI_DT, horizon - time);
    const before = { x: shot.x, y: shot.y };
    time += dt;
    stepProjectileMotion(shot, launch, frame.world.now + time * 1e3, dt);
    const surface = frame.world.platforms.find((platform) => checkProjectileCollision(shot, before, platform));
    if (surface) {
      const size = POOL_SIZE["toxic-pool"];
      const x = Math.max(surface.x, Math.min(shot.x + shot.width / 2 - size / 2, surface.x + surface.width - size));
      return usefulPool(x, surface.y - size / 2, time) ? "pool" : null;
    }
    const target = { ...targetAt(time), width: PLAYER_SIZE, height: PLAYER_SIZE };
    const body = getProjectileCollisionTime(shot, before, target) ?? Infinity;
    const sword = frame.hitboxes.reduce((first, hitbox) => hitbox.ownerId !== launch.id && hitbox.canDeflectProjectiles && frame.world.now + time * 1e3 - hitbox.createdAt <= hitbox.duration ? Math.min(first, getProjectileCollisionTime(shot, before, hitbox) ?? Infinity) : first, Infinity);
    const vineTime = frame.world.mapId === "jungle" ? frame.vines.reduce((first, vine) => frame.world.now + time * 1e3 - vine.createdAt <= vine.duration ? Math.min(first, getProjectileCollisionTime(shot, before, vine) ?? Infinity) : first, Infinity) : Infinity;
    const coil = findProjectileCoilContact(shot, coils, before);
    const coilTime = coil ? getProjectileCollisionTime(shot, before, coil) ?? Infinity : Infinity;
    if (Math.min(vineTime, coilTime) < Math.min(body, sword)) return vineTime < coilTime ? "vine" : null;
    if (sword < body) return null;
    if (body < Infinity) return shieldFacesX({ ...opponent, ...target }, before.x + shot.width / 2) ? null : "target";
    if (shot.x + shot.width < 0 || shot.x > ARENA.width || shot.y + shot.height < 0 || shot.y > ARENA.height) {
      const size = POOL_SIZE["toxic-pool"];
      return usefulPool(shot.x + shot.width / 2 - size / 2, shot.y + shot.height / 2 - size / 2, time) ? "pool" : null;
    }
    for (const coil2 of coils) stepCoilMotion(coil2, frame.world.platforms, dt * 1e3);
  }
  return null;
}

// src/hooks/ai/directShot.ts
function directShotOutcome(frame, owner, opponent, spawn, targetAt) {
  if (spawn.type !== "net" && spawn.type !== "electric-orb") return { kind: "uncertain", step: 0, timeMs: 0 };
  const properties = projectileProperties(spawn.type, spawn.velocityX, spawn.velocityY);
  const width = spawn.width ?? properties.width, height = spawn.height ?? properties.height;
  const shot = {
    ...properties,
    ...spawn,
    width,
    height,
    id: "prospective-direct-shot",
    ownerId: owner.id,
    x: spawn.x - width / 2,
    y: spawn.y - height / 2,
    createdAt: frame.world.now,
    lastHitTime: {}
  };
  const firstDt = frame.times[1];
  for (let step = 1; step <= frame.steps; step++) {
    const elapsed = frame.times[step], dt = elapsed - frame.times[step - 1];
    const timeMs = Math.max(0, elapsed - firstDt) * 1e3, now = frame.world.now + timeMs;
    const outcome = { step, timeMs };
    if (step > 1 && frame.forecasts && elapsed * 1e3 > frame.forecasts.projectiles.horizonMs + 1e-6)
      return { kind: "uncertain", ...outcome };
    if (timeMs > shot.lifetime) return { kind: "miss", ...outcome };
    const before = { x: shot.x, y: shot.y };
    stepProjectileMotion(shot, owner, now, dt);
    if (shot.hasGravity && frame.world.platforms.some((platform) => checkProjectileCollision(shot, before, platform)))
      return { kind: "surface", ...outcome };
    const target = { ...opponent, ...targetAt(elapsed), width: PLAYER_SIZE, height: PLAYER_SIZE };
    const body = getProjectileCollisionTime(shot, before, target) ?? Infinity;
    const outside = shot.x + width < 0 || shot.x > ARENA.width || shot.y + height < 0 || shot.y > ARENA.height;
    if (outside && body === Infinity) return { kind: "miss", ...outcome };
    const sword = shot.canBeDeflected ? frame.hitboxes.reduce((first, hitbox) => hitbox.ownerId !== owner.id && hitbox.canDeflectProjectiles && now - hitbox.createdAt <= hitbox.duration ? Math.min(first, getProjectileCollisionTime(shot, before, hitbox) ?? Infinity) : first, Infinity) : Infinity;
    const vineTime = frame.world.mapId === "jungle" ? frame.vines.reduce((first, vine) => now - vine.createdAt <= vine.duration ? Math.min(first, getProjectileCollisionTime(shot, before, vine) ?? Infinity) : first, Infinity) : Infinity;
    const coil = findProjectileCoilContact(shot, frame.coilSnapshots.get(step) ?? [], before);
    const coilTime = coil ? getProjectileCollisionTime(shot, before, coil) ?? Infinity : Infinity;
    if (Math.min(vineTime, coilTime) < Math.min(body, sword)) {
      if (vineTime < coilTime) return { kind: "vine", ...outcome };
      const pending = frame.paths.reduce((sum, path) => sum + path.coilContacts.reduce((damage, contact) => damage + (contact.step === step && contact.coilId === coil.id ? contact.rawDamage : 0), 0), 0);
      const remainingHealth = coil.health === void 0 ? void 0 : Math.max(0, coil.health - pending);
      return {
        kind: "coil",
        ...outcome,
        coilId: coil.id,
        rawDamage: shot.damage,
        remainingHealth,
        marginalDamage: remainingHealth === void 0 ? void 0 : Math.min(remainingHealth, Math.max(0, shot.damage))
      };
    }
    if (sword < body) return { kind: "sword", ...outcome };
    if (body < Infinity) {
      const blocked = target.isInvulnerable || target.isEvading || shieldFacesX(target, before.x + width / 2);
      return { kind: blocked ? "shield" : "enemy", ...outcome };
    }
  }
  return { kind: "uncertain", step: frame.steps, timeMs: Math.max(0, frame.times[frame.steps] - firstDt) * 1e3 };
}

// src/hooks/ai/coilClear.ts
function singleCoilSurvivalContext(frame, player) {
  const hostile = frame.zones.filter((z) => z.ownerId !== player.id);
  if (hostile.length !== 1 || hostile[0].type !== "tesla-coil" || hostile[0].health === void 0 || hostile[0].health <= 0 || player.isInvulnerable || player.isFrozen || player.damageReduction !== 0 || player.burnDuration > 0 || player.poisonDuration > 0 || player.knockbackVelocityX || player.knockbackVelocityY || frame.world.mapId === "volcano" || frame.world.sandstormActive || frame.souls.length || frame.world.lightningStrikes.some((s) => !s.struck) || frame.world.projectiles.some((p) => p.ownerId !== player.id) || frame.world.attackHitboxes.some((h) => h.ownerId !== player.id)) return void 0;
  return hostile[0].id;
}
function coilExposure(frame, player, coilId, points, clear) {
  let damage = 0, lethalAtMs, blastContact = false;
  let lastAttack = frame.world.hazardZones.find((z) => z.id === coilId)?.lastAttack ?? 0;
  for (let step = 1; step <= frame.steps; step++) {
    const elapsed = frame.times[step] * 1e3;
    if (step > 1 && frame.forecasts && elapsed > frame.forecasts.environment.horizonMs + 1e-6)
      return { damage, lethalAtMs, blastContact, uncertain: true };
    const snapshot = frame.coilSnapshots.get(step)?.find((z) => z.id === coilId), point = points[step];
    if (!snapshot || snapshot.health === void 0 || !point)
      return { damage, lethalAtMs, blastContact, uncertain: true };
    const health = snapshot.health, coil = { ...snapshot };
    const now = frame.world.now + Math.max(0, elapsed - frame.times[1] * 1e3);
    const pending = frame.paths.reduce((sum, path) => sum + path.coilContacts.reduce((total, contact) => total + (contact.step === step && contact.coilId === coilId ? contact.rawDamage : 0), 0), 0);
    const destroyed = health - pending - (clear?.step === step ? clear.rawDamage : 0) <= 0;
    const expired = now - coil.createdAt > coil.duration;
    if (destroyed || expired) {
      const blast = coilExplosionGeometry(coil, destroyed ? "destroyed" : "expired");
      if (playerOverlapsRect(point, blast)) {
        damage += coil.damage * blast.damageMultiplier;
        blastContact = true;
      }
    } else {
      stepCoilMotion(coil, frame.world.platforms, (frame.times[step] - frame.times[step - 1]) * 1e3);
      const distance = Math.hypot(
        coil.x + coil.width / 2 - point.x - PLAYER_SIZE / 2,
        coil.y + coil.height / 2 - point.y - PLAYER_SIZE / 2
      );
      if (distance < (coil.attackRange || 150) && !(lastAttack && now - lastAttack < (coil.attackCooldown || 200))) {
        damage += coil.damage;
        lastAttack = now;
      }
    }
    if (lethalAtMs === void 0 && damage >= player.health) lethalAtMs = elapsed;
    if (destroyed || expired) return { damage, lethalAtMs, blastContact, uncertain: false };
  }
  return { damage, lethalAtMs, blastContact, uncertain: false };
}
function rootedCoilRescue(frame, player, launch, outcome) {
  if (outcome.kind !== "coil" || outcome.remainingHealth === void 0 || outcome.remainingHealth <= 0 || outcome.rawDamage < outcome.remainingHealth || !player.isGrounded || player.rootDuration <= frame.world.deltaTime || player.isInvulnerable || player.isFrozen || player.damageReduction !== 0 || launch.x !== player.x || launch.y !== player.y || player.knockbackVelocityX || player.knockbackVelocityY || player.velocityY || frame.world.projectiles.some((p) => p.ownerId !== player.id) || frame.world.attackHitboxes.some((h) => h.ownerId !== player.id) || frame.zones.some((z) => z.ownerId !== player.id && z.id !== outcome.coilId)) return false;
  let health = player.health, clearedHealth;
  let lastAttack = frame.world.hazardZones.find((z) => z.id === outcome.coilId)?.lastAttack ?? 0;
  for (let step = 1; step <= frame.steps; step++) {
    const elapsed = frame.times[step] * 1e3;
    const timeMs = Math.max(0, elapsed - frame.times[1] * 1e3), now = frame.world.now + timeMs;
    if (elapsed >= player.rootDuration || elapsed >= player.attackCooldownRemaining) return false;
    const snapshot = frame.coilSnapshots.get(step)?.find((z) => z.id === outcome.coilId);
    if (!snapshot || snapshot.health === void 0) return false;
    const coil = { ...snapshot };
    const pending = frame.paths.reduce((sum, path) => sum + path.coilContacts.reduce((damage2, contact) => damage2 + (contact.step === step && contact.coilId === coil.id ? contact.rawDamage : 0), 0), 0);
    const remaining = coil.health - pending;
    const destroyed = remaining <= 0, expired = now - coil.createdAt > coil.duration;
    const damage = coil.damage * (1 - player.damageReduction);
    if (step === outcome.step) {
      const blast = coilExplosionGeometry(coil, "destroyed");
      clearedHealth = health - (playerOverlapsRect(launch, blast) ? damage * blast.damageMultiplier : 0);
    }
    if (destroyed || expired) {
      const blast = coilExplosionGeometry(coil, destroyed ? "destroyed" : "expired");
      if (playerOverlapsRect(launch, blast)) health -= damage * blast.damageMultiplier;
    } else {
      stepCoilMotion(coil, frame.world.platforms, (frame.times[step] - frame.times[step - 1]) * 1e3);
      const distance = Math.hypot(
        coil.x + coil.width / 2 - launch.x - PLAYER_SIZE / 2,
        coil.y + coil.height / 2 - launch.y - PLAYER_SIZE / 2
      );
      if (distance < (coil.attackRange || 150) && !(lastAttack && now - lastAttack < (coil.attackCooldown || 200))) {
        health -= damage;
        lastAttack = now;
      }
    }
    if (health <= 0) return clearedHealth !== void 0 && clearedHealth > 0;
    if (destroyed || expired) return false;
  }
  return false;
}

// src/hooks/ai/combat.ts
function chooseCombat(frame, player, opponent, model, chosen, facingTarget, threatened, strategy, targetAt, allowLongRange = false, options, archerShot, rangedShots) {
  const traits = options?.traits ?? NEUTRAL_AI_TRAITS;
  const understanding = (options?.parameters.character ?? 100) / 100;
  const { now, platforms, mapId } = frame.world;
  const character = player.character, id = character.id;
  const dx = opponent.x - player.x, dy = opponent.y - player.y, distance = Math.hypot(dx, dy);
  const toward = dx >= 0 ? 1 : -1;
  const movement = { left: chosen.direction < 0, right: chosen.direction > 0, jump: chosen.jump, down: chosen.drop };
  const rawMovement = player.isHacked ? { left: movement.right, right: movement.left, jump: movement.down, down: movement.jump } : movement;
  const launch = { ...player, ...predictActionStart(frame.world, player, rawMovement, player.isShielding) };
  const launchFacing = launch.facingRight ? 1 : -1;
  const lowHealth = player.health < player.maxHealth * 0.35;
  const zones = frame.zones.filter((z) => z.ownerId !== player.id);
  const warnings = frame.world.lightningStrikes.filter((s) => !s.struck && now - s.warningStart <= 1500);
  const targetVulnerable = !opponent.isInvulnerable && !opponent.isEvading;
  const shieldFacingUs = shieldFacesX(opponent, player.x + PLAYER_SIZE / 2);
  let castingPreference = 1;
  const canHit = (speed, vertical = 0, gravity = 0, tolerance = 30, range = character.attackRange, breakVine = false, reflectable = true, lifetime = DEFAULT_PROJECTILE_LIFETIME_MS, firstShot, from = launch) => {
    if (firstShot) {
      if (!allowLongRange && Math.abs(opponent.x - from.x) > range + PLAYER_SIZE / 2) return false;
      return directShotOutcome(frame, from, opponent, firstShot, targetAt).kind === "enemy";
    }
    const shotFacing = from.facingRight ? 1 : -1;
    const origin = { x: from.x + PLAYER_SIZE / 2, y: from.y + PLAYER_SIZE / 2 };
    let time = Math.max(0, Math.abs(opponent.x - from.x) - PLAYER_SIZE / 2) / speed;
    let target = targetAt(time);
    time = Math.max(0, Math.abs(target.x - from.x) - PLAYER_SIZE / 2) / speed;
    target = targetAt(time);
    if (time * 1e3 > lifetime) return false;
    const effectiveRange = allowLongRange && !isMelee(id) ? Infinity : range;
    if (Math.abs(target.x - from.x) > effectiveRange + PLAYER_SIZE / 2 || Math.sign(target.x - from.x) !== shotFacing) return false;
    const shotY = origin.y + vertical * time + gravity * time * time / 2;
    if (Math.abs(shotY - target.y - PLAYER_SIZE / 2) >= tolerance * (0.6 + 0.4 * castingPreference)) return false;
    const width = 12, height = 12;
    let before = { x: origin.x, y: origin.y };
    for (let t = AI_DT; t <= time + AI_DT; t += AI_DT) {
      const at = Math.min(t, time);
      const after = { x: origin.x + shotFacing * speed * at, y: origin.y + vertical * at + gravity * at * at / 2, width, height };
      if (gravity && platforms.some((p) => checkProjectileCollision(after, before, p))) return false;
      if (frame.vines.some((v) => now + at * 1e3 - v.createdAt <= v.duration && checkProjectileCollision(after, before, v))) return breakVine;
      if (reflectable && frame.hitboxes.some((h) => h.ownerId === opponent.id && h.canDeflectProjectiles && now + at * 1e3 - h.createdAt <= h.duration && checkProjectileCollision(after, before, h))) return false;
      before = after;
    }
    return true;
  };
  let attack = false;
  const scatter = id === "hunter" && rangedShots && facingTarget && targetVulnerable ? rangedShots.scatter(launch) : void 0;
  const rocketFacing = launchFacing;
  const normalRocket = id === "rocketeer" && facingTarget && targetVulnerable ? rangedShots ? rangedShots.rocket(launch, false) : rocketeerShot(frame, launch, opponent, targetAt, false, rocketFacing, allowLongRange) : null;
  const guidedRocket = id === "rocketeer" && facingTarget && targetVulnerable && !opponent.isInvisible ? (rangedShots ? rangedShots.rocket(launch, true) : rocketeerShot(frame, launch, opponent, targetAt, true, rocketFacing, allowLongRange)) === "target" : false;
  if (facingTarget && targetVulnerable && player.attackCooldownRemaining <= 0) {
    if (isMelee(id)) {
      const geometry = basicMeleeGeometry(launch);
      const target = { ...opponent, ...targetAt(frame.times[1]) };
      attack = !shieldFacesX(target, launch.x + PLAYER_SIZE / 2) && !!geometry && playerOverlapsRect(target, geometry);
    } else if (!shieldFacingUs) {
      const range = allowLongRange ? Infinity : character.attackRange;
      if (id === "rocketeer") attack = rangedShots ? normalRocket === "target" || normalRocket === "vine" : normalRocket !== null;
      else if (id === "archer") attack = archerShot && (options?.parameters.character ?? 100) >= 50 ? (archerShot.kind === "enemy" || archerShot.kind === "vine") && Math.abs(opponent.x - launch.x) <= range + PLAYER_SIZE / 2 : canHit(1e3, -80, 190, 30, range, true);
      else if (id === "scientist") attack = scientistFlask(frame, launch, opponent, targetAt, allowLongRange) !== null;
      else if (id === "hunter") attack = scatter ? scatter.hits > 0 || scatter.vines > 0 : canHit(player.hunterFocusedDuration ? 1562.5 : 1250, 0, 0, 35, allowLongRange ? Infinity : player.hunterFocusedDuration ? 350 : 275, true, true, HUNTER_BULLET_LIFETIME_MS);
      else attack = canHit(id === "mage" ? 780 : id === "hacker" ? 800 : 700, 0, 0, 30, range, true);
    }
  }
  const findParryDirection = (candidate) => {
    for (const path of frame.paths) {
      if (path.projectile.ownerId === player.id || !path.projectile.canBeDeflected) continue;
      const direction = path.projectile.x + path.projectile.width / 2 >= player.x + PLAYER_SIZE / 2 ? 1 : -1;
      if (candidate.direction && candidate.direction !== direction) continue;
      const parryMovement = { left: direction < 0, right: direction > 0, jump: candidate.jump, down: candidate.drop };
      const parryRaw = player.isHacked ? { left: parryMovement.right, right: parryMovement.left, jump: parryMovement.down, down: parryMovement.jump } : parryMovement;
      const parryLaunch = { ...player, ...predictActionStart(frame.world, player, parryRaw, false) };
      const sword = basicMeleeGeometry(parryLaunch);
      for (let i = 1; i <= path.endStep && (frame.times[i] - frame.times[1]) * 1e3 <= NINJA_PARRY_MS + 1e-6; i++) {
        const shot = { x: path.x[i], y: path.y[i], width: path.projectile.width, height: path.projectile.height };
        const before = { x: path.x[i - 1], y: path.y[i - 1] };
        const swordTime = getProjectileCollisionTime(shot, before, sword);
        const bodyTime = getProjectileCollisionTime(shot, before, { ...parryLaunch, width: PLAYER_SIZE, height: PLAYER_SIZE });
        if (swordTime !== null && (bodyTime === null || swordTime < bodyTime)) {
          return direction;
        }
      }
    }
    return void 0;
  };
  let parryTurn, skillTurn;
  if (id === "ninja" && player.attackCooldownRemaining <= 0) {
    parryTurn = findParryDirection(chosen);
    if (parryTurn !== void 0) attack = true;
  }
  if (id === "hacker" && attack && frame.zones.some((z) => z.ownerId === player.id && z.type === "packet-block-zone" && overlapsPlayer(player, z))) {
    const arrival = targetAt(Math.abs(dx) / 800);
    const selfRisk = zones.reduce((sum, z) => sum + hazardRisk(arrival, z), 0) * (lowHealth ? 1.8 : 1);
    const enemyRisk = frame.zones.reduce((sum, z) => sum + (z.ownerId === player.id ? hazardRisk(player, z) : 0), 0);
    const silenceValue = !opponent.isSilenced && opponent.mana >= opponent.character.skill.manaCost ? 45 : 0;
    if (selfRisk > enemyRisk + silenceValue || mapId === "volcano" && arrival.y >= FLOOR_Y - 30 || warnings.some((s) => Math.abs(arrival.x + PLAYER_SIZE / 2 - s.x) < 55)) attack = false;
  }
  let skill = false, ultimate = false;
  let selectedCoilClear;
  let coilCasts = [];
  const canCast = !player.isSilenced && !player.isClone;
  castingPreference = traits.ultimate;
  if (canCast && traits.ultimate > 0 && player.mana >= character.ultimate.manaCost && !player.isChargingSkill && targetVulnerable) {
    const eagerDistance = distance / Math.max(0.25, traits.ultimate);
    switch (id) {
      case "rocketeer":
        ultimate = player.napalmDuration <= 0 && eagerDistance < 600 && (normalRocket === "target" && player.attackCooldownRemaining < 300 || guidedRocket && player.skillCooldownRemaining < 1200);
        break;
      case "gladiator":
        ultimate = player.buffDuration <= 0 && (eagerDistance < 240 || lowHealth && threatened);
        break;
      case "archer":
        ultimate = !(player.archerBurstRemaining > 0) && facingTarget && !shieldFacingUs && canHit(1e3, -80, 190, 65, 650);
        break;
      case "mage":
        ultimate = player.mageUltimateDuration <= 0 && eagerDistance < 420;
        break;
      case "ninja":
        ultimate = !player.isInvisible && (eagerDistance < 350 || threatened);
        break;
      case "scientist":
        ultimate = eagerDistance < 200 && !frame.zones.some((z) => z.ownerId === player.id && z.type === "tesla-coil");
        break;
      case "hunter":
        ultimate = (player.hunterFocusedDuration ?? 0) <= 0 && Math.abs(dy) < 65 && eagerDistance < 340 && (!scatter || facingTarget && scatter.vines === 0 && scatter.blocked === 0 && distance <= hunterSpacing({ ...player, hunterFocusedDuration: 5e3 }));
        break;
      case "reaper":
        ultimate = !player.isFlying && (eagerDistance < 300 || lowHealth && threatened);
        break;
      case "ice-mage":
        ultimate = facingTarget && !shieldFacingUs && canHit(600, -100, 600, 100, 450);
        break;
      case "hacker":
        ultimate = !opponent.isHacked && eagerDistance < 600;
        break;
    }
  }
  if (ultimate && options && options.random() > Math.min(1, traits.ultimate * (0.5 + understanding * 0.5))) ultimate = false;
  const reservedMana = character.skill.manaCost * Math.max(1, traits.recovery / Math.max(0.25, traits.skill));
  castingPreference = traits.skill;
  if (canCast && !ultimate && (traits.skill > 0 || player.isChargingSkill) && player.mana >= reservedMana && player.skillCooldownRemaining <= 0) {
    switch (id) {
      case "rocketeer":
        skill = guidedRocket;
        break;
      case "gladiator": {
        const incoming = frame.paths.find((path) => path.projectile.ownerId !== player.id && path.projectile.canBeDeflected && Array.from({ length: Math.min(path.endStep, 8) }, (_, i) => i + 1).some((i) => getProjectileCollisionTime(
          { x: path.x[i], y: path.y[i], width: path.projectile.width, height: path.projectile.height },
          { x: path.x[i - 1], y: path.y[i - 1] },
          { ...player, width: PLAYER_SIZE, height: PLAYER_SIZE }
        ) !== null));
        if (incoming && traits.defense > 0 && player.mana >= 5) {
          skillTurn = incoming.projectile.x + incoming.projectile.width / 2 >= player.x + PLAYER_SIZE / 2 ? 1 : -1;
          skill = true;
          break;
        }
        const learnedAttackSoon = model.attackCount >= 2 && model.lastAttackAt !== void 0 && now - model.lastAttackAt > model.attackInterval - 180;
        skill = traits.defense > 0 && player.mana >= 5 && facingTarget && (threatened || isMelee(opponent.character.id) && distance < 140 * traits.defense && (opponent.attackCooldownRemaining < 180 || learnedAttackSoon));
        break;
      }
      case "archer":
        skill = player.poisonArrowsRemaining === 0 && targetVulnerable && canHit(1e3, -80, 190, 50, 650);
        break;
      case "mage": {
        const fallTime = Math.max(0, opponent.y - 21) / 750;
        const landing = targetAt(fallTime);
        const blocked = frame.vines.some((v) => v.x < opponent.x + PLAYER_SIZE / 2 + 21 && v.x + v.width > opponent.x + PLAYER_SIZE / 2 - 21 && v.y < landing.y && now + fallTime * 1e3 - v.createdAt <= v.duration);
        skill = targetVulnerable && !blocked && Math.abs(landing.x - opponent.x) < (opponent.isFrozen || opponent.rootDuration > 0 ? 80 : 48) * (0.5 + 0.5 * traits.skill);
        break;
      }
      case "ninja": {
        const direction = strategy === "escape" ? parryTurn ?? chosen.direction : toward;
        const dashInput = { left: direction < 0, right: direction > 0, jump: chosen.jump, down: chosen.drop };
        const dashRaw = player.isHacked ? { left: dashInput.right, right: dashInput.left, jump: dashInput.down, down: dashInput.jump } : dashInput;
        const dashStart = predictActionStart(frame.world, player, dashRaw, true);
        const landing = { x: clampPlayerX(dashStart.x + (dashStart.facingRight ? 1 : -1) * NINJA_DASH_DISTANCE), y: dashStart.y };
        const safe = mapId !== "volcano" || platforms.some((p) => p.id !== "ground" && landing.x + PLAYER_SIZE > p.x && landing.x < p.x + p.width && p.y >= landing.y + PLAYER_SIZE && p.y < FLOOR_Y);
        skill = !!direction && safe && (strategy === "escape" || facingTarget && Math.abs(dy) < 65 && Math.abs(dx) > 190 / (0.5 + 0.5 * traits.skill) && Math.abs(dx) < 460) && zones.every((z) => !hazardRisk(landing, z)) && warnings.every((s) => Math.abs(landing.x + PLAYER_SIZE / 2 - s.x) >= 55);
        if (skill) skillTurn = direction;
        break;
      }
      case "scientist": {
        const charge = now - (player.skillChargeStartTime ?? now);
        const orb = scientistOrbLaunch(launch, player.isChargingSkill ? charge : 1500, character.attackDamage);
        const shot = facingTarget && targetVulnerable && !shieldFacingUs && canHit(
          850,
          0,
          0,
          40,
          650,
          false,
          false,
          projectileProperties("electric-orb").lifetime,
          orb
        );
        const stable = !chosen.jump && !chosen.drop && (mapId !== "volcano" || player.isGrounded);
        skill = player.isChargingSkill ? stable && charge < 3500 && !(shot && charge >= 1500) && !threatened : stable && shot && !threatened;
        break;
      }
      case "hunter": {
        const ticked = { ...player };
        stepPlayerMobilityBuffs(ticked, frame.world.deltaTime);
        const net = hunterNetLaunch(launch, character.attackDamage * (1 + ticked.damageBoost) * (frame.world.isOvertime ? 2 : 1));
        const outcome = directShotOutcome(frame, launch, opponent, net, targetAt);
        const rescue = !chosen.jump && !chosen.drop && rootedCoilRescue(frame, player, launch, outcome);
        if (rescue && outcome.kind === "coil") selectedCoilClear = outcome;
        skill = rescue || facingTarget && targetVulnerable && !shieldFacingUs && !(opponent.isMarked && opponent.markOwnerId === player.id) && (allowLongRange || Math.abs(opponent.x - launch.x) <= 520) && outcome.kind === "enemy";
        const coilId = singleCoilSurvivalContext(frame, player);
        if (coilId) for (const direction of [-1, 0, 1]) {
          const variant = { direction, jump: false, drop: false };
          const input = { left: direction < 0, right: direction > 0, jump: false, down: false };
          const raw = player.isHacked ? { ...input, left: input.right, right: input.left } : input;
          const from = { ...player, ...predictActionStart(frame.world, player, raw, true) };
          const cast = directShotOutcome(frame, from, opponent, hunterNetLaunch(
            from,
            character.attackDamage * (1 + ticked.damageBoost) * (frame.world.isOvertime ? 2 : 1)
          ), targetAt);
          if (cast.kind === "coil" && cast.coilId === coilId && cast.remainingHealth !== void 0 && cast.remainingHealth > 0 && cast.rawDamage >= cast.remainingHealth) coilCasts.push({ action: variant, outcome: cast });
        }
        break;
      }
      case "reaper":
        skill = facingTarget && targetVulnerable && !shieldFacingUs && !frame.paths.some((p) => p.projectile.ownerId === player.id && p.projectile.type === "bat") && canHit(550, 0, 0, 55, 550, false, false);
        break;
      case "ice-mage":
        skill = facingTarget && targetVulnerable && !shieldFacingUs && canHit(920, 0, 0, 65, 600);
        break;
      case "hacker":
        skill = Math.abs(dy) < 130 && Math.abs(dx) < 430 * (0.5 + 0.5 * traits.skill) && !frame.zones.some((z) => z.ownerId === player.id && z.type === "packet-block-zone") && facingTarget;
        break;
    }
  }
  if ((skill || coilCasts.length > 0) && !player.isChargingSkill && !player.isShielding && options && options.random() > Math.min(1, traits.skill * (0.5 + understanding * 0.5))) {
    skill = false;
    selectedCoilClear = void 0;
    coilCasts = [];
  }
  if (attack && traits.aggression < 1 && options && options.random() > traits.aggression) attack = false;
  const attackIntent = attack;
  const action = { ...chosen, direction: skill && skillTurn !== void 0 ? skillTurn : attack && parryTurn !== void 0 ? parryTurn : chosen.direction };
  const resolveAttack = (action2, skill2) => {
    if (!attackIntent || !isMelee(id)) return attackIntent;
    const finalInput = { left: action2.direction < 0, right: action2.direction > 0, jump: action2.jump, down: action2.drop };
    const finalRaw = player.isHacked ? { left: finalInput.right, right: finalInput.left, jump: finalInput.down, down: finalInput.jump } : finalInput;
    const finalLaunch = { ...player, ...predictActionStart(frame.world, player, finalRaw, skill2) };
    const geometry = basicMeleeGeometry(finalLaunch);
    const target = { ...opponent, ...targetAt(frame.times[1]) };
    const hitsTarget = targetVulnerable && !shieldFacesX(target, finalLaunch.x + PLAYER_SIZE / 2) && playerOverlapsRect(target, geometry);
    return hitsTarget || id === "ninja" && findParryDirection(action2) !== void 0;
  };
  attack = resolveAttack(action, skill);
  const alternatives = [{ action, attack, skill, castValue: 0, coilClear: selectedCoilClear }];
  if (id === "scientist" && skill && !player.isChargingSkill)
    alternatives.push({ action, attack, skill: false, castValue: 0 });
  if (selectedCoilClear) alternatives.push({ action, attack, skill: false, castValue: 0 });
  for (const cast of coilCasts) if (!alternatives.some((p) => p.skill && p.action.direction === cast.action.direction && !p.action.jump && !p.action.drop && p.coilClear)) alternatives.push({
    action: cast.action,
    attack: attack && cast.action.direction === action.direction && !action.jump && !action.drop,
    skill: true,
    castValue: 0,
    coilClear: cast.outcome
  });
  if (skill && (id === "gladiator" || id === "ninja")) {
    const fallback = { ...chosen, direction: attackIntent && parryTurn !== void 0 ? parryTurn : chosen.direction };
    alternatives.push({ action: fallback, skill: false, attack: resolveAttack(fallback, false), castValue: 0 });
    if (id === "gladiator") for (const direction of [-1, 0, 1]) {
      if (direction === action.direction) continue;
      const variant = { ...chosen, direction };
      alternatives.push({ action: variant, skill: true, attack: resolveAttack(variant, true), castValue: 0 });
    }
  }
  if (id === "scientist" && player.isChargingSkill && canCast && player.mana >= character.skill.manaCost) {
    const charge = now - (player.skillChargeStartTime ?? now);
    if (skill && charge + frame.times[frame.steps] * 1e3 > 3500)
      alternatives.push({ action, attack, skill: false, castValue: 0 });
    if (!skill && charge < 3500) alternatives.push({ action, attack, skill: true, castValue: 0 });
    for (const direction of [-1, 0, 1]) {
      const variant = { ...chosen, direction };
      const input = { left: direction < 0, right: direction > 0, jump: variant.jump, down: variant.drop };
      const raw = player.isHacked ? { left: input.right, right: input.left, jump: input.down, down: input.jump } : input;
      const from = { ...player, ...predictActionStart(frame.world, player, raw, false) };
      const orb = scientistOrbLaunch(from, charge, character.attackDamage);
      const hits = targetVulnerable && !shieldFacesX(opponent, from.x + PLAYER_SIZE / 2) && canHit(850, 0, 0, 40, 650, false, false, projectileProperties("electric-orb").lifetime, orb, from);
      const basic = attackIntent && scientistFlask(frame, from, opponent, targetAt, allowLongRange) !== null;
      if (hits && (charge >= 1500 || !skill)) {
        const castValue = orb.damage * 1.3 * traits.skill;
        const released = alternatives.find((proposal) => !proposal.skill && proposal.action.direction === direction);
        if (released) released.castValue = castValue;
        else alternatives.push({ action: variant, attack: basic, skill: false, castValue });
      }
    }
  }
  return { attack, skill, ultimate, action, alternatives };
}

// src/hooks/ai/random.ts
function seededRandom(seed) {
  let state = seed >>> 0;
  return {
    next: () => {
      state = Math.imul(state, 1664525) + 1013904223 >>> 0;
      return (state + 0.5) / 4294967296;
    },
    state: () => state
  };
}
function gaussian(random) {
  return Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, random()))) * Math.cos(2 * Math.PI * random());
}

// src/hooks/ai/meleeOpportunity.ts
function meleeOpportunityAt(player, target, elapsedMs, readyAt) {
  if (!player.character || elapsedMs < readyAt || player.isStunned || player.isFrozen || target.isInvulnerable || target.isEvading || target.dodgesRemaining > 0 || shieldFacesX(target, player.x + PLAYER_SIZE / 2)) return null;
  const geometry = basicMeleeGeometry(player);
  if (!geometry || !playerOverlapsRect(target, geometry)) return null;
  return elapsedMs + player.character.attackCooldown;
}

// src/hooks/ai/charge.ts
function scientistChargeMotion(world, player, start, hold) {
  const blocked = player.silenceDuration > world.deltaTime || world.hazardZones.some((zone) => zone.type === "packet-block-zone" && zone.ownerId !== player.id && (playerOverlapsRect(player, zone) || playerOverlapsRect({ ...player, ...start }, zone)));
  const wasCharging = player.isChargingSkill && !blocked;
  const regen = wasCharging ? 0 : player.character.manaRegen / 100 * world.deltaTime / 1e3 * player.maxMana * (world.isOvertime ? 2 : 1) * (player.mageUltimateDuration > world.deltaTime ? 1.67 : 1);
  const funded = Math.min(player.maxMana, player.mana + regen) >= player.character.skill.manaCost;
  const active = !blocked && funded && (wasCharging || hold && player.skillCooldownRemaining <= world.deltaTime);
  const beganAt = wasCharging ? player.skillChargeStartTime ?? world.now : world.now;
  const charging = active && hold && world.now - beganAt <= 3500;
  const alreadyOvercharged = active && world.now - beganAt > 3500;
  const overchargeAt = alreadyOvercharged ? 0 : charging ? beganAt + 3500 - world.now : Infinity;
  return {
    overchargeAt,
    speedAt(elapsedMs, deltaMs) {
      const overcharged = alreadyOvercharged || elapsedMs - deltaMs > overchargeAt;
      if (overcharged && elapsedMs - overchargeAt <= 1750) return 0;
      return playerMoveSpeed({
        ...player,
        isChargingSkill: charging && !overcharged,
        skillChargeStartTime: beganAt,
        isSlowed: player.isSlowed || overcharged,
        slowAmount: overcharged ? 0.4 : player.slowAmount
      }, world.now + elapsedMs);
    }
  };
}

// src/hooks/ai/archerShot.ts
function archerShotOutcome(frame, owner, opponent, origin, leadMs, targetAt, burst = false) {
  if ((opponent.x - origin.x) * (origin.facingRight ? 1 : -1) < -PLAYER_SIZE || Math.abs(opponent.x - origin.x) > owner.character.attackRange + PLAYER_SIZE / 2)
    return { kind: "miss", timeMs: leadMs, damage: 0 };
  const launch = basicProjectileLaunches({ ...owner, facingRight: origin.facingRight }, owner.character.attackDamage)[0];
  if (!launch) return { kind: "uncertain", timeMs: leadMs, damage: 0 };
  const angle = Math.atan2(-80, 1e3);
  const velocityX = burst ? (origin.facingRight ? 1 : -1) * Math.hypot(1e3, 80) * Math.cos(angle) : launch.velocityX;
  const velocityY = burst ? Math.hypot(1e3, 80) * Math.sin(angle) : launch.velocityY;
  const properties = projectileProperties(launch.type, velocityX, velocityY);
  const shot = {
    ...properties,
    ...launch,
    velocityX,
    velocityY,
    id: "prospective-archer-arrow",
    ownerId: owner.id,
    x: origin.x + PLAYER_SIZE / 2 - properties.width / 2,
    y: origin.y + PLAYER_SIZE / 2 - properties.height / 2,
    createdAt: frame.world.now + leadMs,
    lastHitTime: {}
  };
  const spawnX = shot.x;
  const firstDt = Math.max(1e-3, frame.world.deltaTime / 1e3);
  const horizon = Math.min(
    shot.lifetime / 1e3,
    (frame.forecasts?.projectiles.horizonMs ?? shot.lifetime) / 1e3 - leadMs / 1e3,
    (frame.forecasts?.opponent.horizonMs ?? shot.lifetime) / 1e3 - leadMs / 1e3
  );
  if (horizon < firstDt) return { kind: "uncertain", timeMs: leadMs, damage: 0 };
  const fallbackCoils = frame.zones.filter((zone) => zone.type === "tesla-coil");
  let step = 1;
  for (let time = firstDt; time <= horizon + 1e-9; time += AI_DT) {
    const dt = time === firstDt ? firstDt : AI_DT;
    const previous = { x: shot.x, y: shot.y };
    stepProjectileMotion(shot, owner, frame.world.now + leadMs + time * 1e3, dt);
    const timeMs = leadMs + time * 1e3;
    const result = (kind) => ({
      kind,
      timeMs,
      damage: kind === "enemy" ? launch.damage * (time * 1e3 > 360 ? 1.15 : 1) : 0
    });
    if (frame.world.platforms.some((platform) => getProjectileCollisionTime(shot, previous, platform) !== null)) return result("surface");
    const target = { ...targetAt(time + leadMs / 1e3), width: PLAYER_SIZE, height: PLAYER_SIZE };
    const body = getProjectileCollisionTime(shot, previous, target) ?? Infinity;
    const now = frame.world.now + timeMs;
    const sword = shot.canBeDeflected ? frame.hitboxes.reduce((first, hitbox) => hitbox.ownerId === opponent.id && hitbox.canDeflectProjectiles && now - hitbox.createdAt <= hitbox.duration ? Math.min(first, getProjectileCollisionTime(shot, previous, hitbox) ?? Infinity) : first, Infinity) : Infinity;
    const vineTime = frame.world.mapId === "jungle" ? frame.vines.reduce((first, vine) => now - vine.createdAt <= vine.duration ? Math.min(first, getProjectileCollisionTime(shot, previous, vine) ?? Infinity) : first, Infinity) : Infinity;
    while (step < frame.steps && frame.times[step] < time + leadMs / 1e3) step++;
    const coil = findProjectileCoilContact(shot, frame.coilSnapshots.get(step) ?? fallbackCoils, previous);
    const coilTime = coil ? getProjectileCollisionTime(shot, previous, coil) ?? Infinity : Infinity;
    if (Math.min(vineTime, coilTime) < Math.min(body, sword)) return result(vineTime < coilTime ? "vine" : "coil");
    if (sword < body) return result("sword");
    if (body < Infinity) {
      if (opponent.isInvulnerable || opponent.isEvading || shieldFacesX({
        x: target.x,
        facingRight: opponent.facingRight,
        isShielding: opponent.isShielding
      }, previous.x + shot.width / 2)) return result("shield");
      const spread = burst ? Math.abs(shot.x - spawnX) * Math.tan(5 * Math.PI / 180) : 0;
      return result(shot.y + shot.height - spread >= target.y && shot.y + spread <= target.y + PLAYER_SIZE ? "enemy" : "uncertain");
    }
    if (shot.x + shot.width < 0 || shot.x > ARENA.width || shot.y + shot.height < 0 || shot.y > ARENA.height) return result("miss");
  }
  return { kind: "uncertain", timeMs: leadMs + horizon * 1e3, damage: 0 };
}

// src/hooks/ai/rangedEnvironment.ts
function rangedLandingPenalty(frame, point, velocityY) {
  if (frame.world.mapId !== "volcano" || velocityY <= 0) return 0;
  const landing = frame.world.platforms.some((platform) => platform.id !== "ground" && platform.y >= point.y + PLAYER_SIZE && point.x + PLAYER_SIZE > platform.x && point.x < platform.x + platform.width);
  return landing ? 0 : Math.max(0, 1 - (FLOOR_Y - point.y) / 240) * 80;
}

// src/hooks/ai/rangedShots.ts
function createRangedShots(frame, player, opponent, targetAt) {
  const scatters = /* @__PURE__ */ new Map();
  const rockets = /* @__PURE__ */ new Map();
  const shotKey = (origin) => `${origin.x}:${origin.y}:${origin.facingRight}`;
  return {
    scatter: (origin) => {
      const key = `${shotKey(origin)}:${origin.leadMs ?? 0}`;
      let result = scatters.get(key);
      if (!result) {
        result = hunterScatter(frame, player, opponent, origin, targetAt, origin.leadMs ?? 0);
        scatters.set(key, result);
      }
      return result;
    },
    rocket: (origin, homing, leadMs = 0) => {
      const key = `${shotKey(origin)}:${homing}:${leadMs}`;
      if (!rockets.has(key)) rockets.set(key, rocketeerShot(
        frame,
        { ...player, ...origin },
        opponent,
        targetAt,
        homing,
        origin.facingRight ? 1 : -1,
        true,
        leadMs
      ));
      return rockets.get(key);
    },
    work: () => ({ scatterCalls: scatters.size, rocketCalls: rockets.size })
  };
}

// src/hooks/ai/controller.ts
var emptyAIKeys = () => ({
  a: false,
  d: false,
  w: false,
  s: false,
  space: false,
  f: false,
  g: false,
  h: false,
  arrowLeft: false,
  arrowRight: false,
  arrowUp: false,
  arrowDown: false,
  enter: false,
  shift: false,
  backslash: false
});
function decideAI(frame, player, model = createOpponentModel(), previous, options, diagnosePosition) {
  const parameters = options?.parameters ?? AI_PRESETS.perfect;
  const traits = options?.traits ?? NEUTRAL_AI_TRAITS;
  const prediction = parameters.prediction / 100;
  const learning = parameters.learning / 100;
  if (learning < 1) model = {
    ...model,
    samples: Math.floor(model.samples.length * learning) ? model.samples.slice(-Math.floor(model.samples.length * learning)) : [],
    turnCount: model.turnCount * learning,
    jumpCadenceCount: model.jumpCadenceCount * learning,
    reactionCount: model.reactionCount * learning,
    attackCount: model.attackCount * learning
  };
  if (learning === 0) model = { ...createOpponentModel(), last: model.last, velocityX: model.velocityX };
  const { world } = frame;
  const { platforms, now, mapId, isOvertime } = world;
  const opponent = world.players[player.id === 1 ? 1 : 0];
  const keys = emptyAIKeys();
  if (!player.character || !opponent.character || player.health <= 0 || opponent.health <= 0) return { keys, memory: previous ?? createAIMemory(player, now), risk: 0 };
  const { goal, memory, strategy } = selectGoal(player, opponent, frame, previous, parameters.character / 100, traits);
  if (player.isStunned || player.isFrozen) {
    memory.movement = void 0;
    return { keys, memory, risk: 0 };
  }
  const id = player.character.id;
  const archerTactics = id === "archer" && parameters.character >= 50;
  const rangedTactics = (id === "hunter" || id === "rocketeer") && parameters.character >= 50 && !(id === "hunter" && singleCoilSurvivalContext(frame, player));
  const toward = opponent.x >= player.x ? 1 : -1;
  const speed = playerMoveSpeed(player, now);
  const lowHealth = player.health < player.maxHealth * 0.35;
  const zones = frame.zones.filter((z) => z.ownerId !== player.id);
  const paths = frame.paths.filter((p) => p.projectile.ownerId !== player.id && !p.projectile.isHackUltimate);
  const pools = frame.pools.filter((p) => p.ownerId !== player.id && (player.isClone || !paths.some((path) => path.projectile.id === p.sourceProjectileId && path.projectile.type === "homing-rocket")));
  const warnings = world.lightningStrikes.filter((s) => !s.struck && now - s.warningStart <= LIGHTNING_WARNING_MS);
  const hitboxes = frame.hitboxes.filter((h) => h.ownerId !== player.id);
  const canJump = !player.isJumping && !player.rootDuration && (player.isGrounded || now - player.lastGroundedTime < COYOTE_TIME);
  const currentPlatform = support(player, platforms);
  const forecast = options?.parameters.forecasts.opponent ?? frame.forecasts?.opponent;
  const enemyFuture = [{ x: opponent.x, y: opponent.y, confidence: 0 }];
  const forecastHorizon = forecast ? prediction > 0 ? forecast.horizonMs / 1e3 : 0 : AI_STEPS * AI_DT;
  predictOpponent(model, opponent, forecastHorizon, platforms, now, true, enemyFuture);
  const error = forecast && prediction > 0 ? frame.opponentError ?? sampleForecastError(forecast, options?.random ?? (() => 0.5)) : { x: 0, y: 0, time: 0 };
  const targetCache = /* @__PURE__ */ new Map();
  const targetAt = (time) => {
    if (forecast) {
      const cached = archerTactics || rangedTactics ? targetCache.get(time) : void 0;
      if (cached) return cached;
      const sample = forecastTime(forecast, error, Math.min(time, forecastHorizon));
      const index = Math.min(enemyFuture.length - 1, Math.floor(sample * 60));
      const next = Math.min(enemyFuture.length - 1, index + 1);
      const start = Math.min(forecastHorizon, index / 60), end = Math.min(forecastHorizon, next / 60);
      const ratio = end > start ? Math.max(0, Math.min(1, (sample - start) / (end - start))) : 0;
      const from = enemyFuture[index], to = enemyFuture[next];
      const point = forecastPoint({ x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio, confidence: from.confidence }, forecast, error, Math.min(time, forecastHorizon));
      const result2 = { ...point, x: opponent.x + (point.x - opponent.x) * prediction, y: opponent.y + (point.y - opponent.y) * prediction };
      if (archerTactics || rangedTactics) targetCache.set(time, result2);
      return result2;
    }
    const tick = Math.round(time * 60);
    if (tick >= 0 && tick < enemyFuture.length) return enemyFuture[tick];
    let result = targetCache.get(tick);
    if (!result) {
      result = predictOpponent(model, opponent, tick / 60, platforms, now, true);
      targetCache.set(tick, result);
    }
    return result;
  };
  const targets = Array.from({ length: frame.steps + 1 }, (_, step) => targetAt(frame.times[step]));
  const environment = options?.parameters.forecasts.environment ?? frame.forecasts?.environment;
  const projectileForecast = options?.parameters.forecasts.projectiles ?? frame.forecasts?.projectiles;
  const environmentPoint = (entity, elapsed, step) => {
    const error2 = frame.environmentErrors.get(entity.id);
    const coil = frame.coilPaths.get(entity.id);
    const point = coil && step !== void 0 ? { ...entity, y: coil[step] } : entity;
    return environment && error2 ? forecastPoint(point, environment, error2, elapsed) : point;
  };
  const environmentTime = (id2, elapsed) => {
    const error2 = frame.environmentErrors.get(id2);
    return environment && error2 ? forecastTime(environment, error2, elapsed) : elapsed;
  };
  let movementEvaluations = 0;
  function evaluate(action, skill = player.isShielding || player.isChargingSkill, sampleNoise = true, clear, track = false) {
    if (diagnosePosition) movementEvaluations++;
    const input = { left: action.direction < 0, right: action.direction > 0, jump: action.jump, down: action.drop };
    const raw = player.isHacked ? { left: input.right, right: input.left, jump: input.down, down: input.jump } : input;
    const start = predictActionStart(world, player, raw, skill);
    const chargeMotion = id === "scientist" ? scientistChargeMotion(world, player, start, skill) : void 0;
    const point = { x: player.x, y: player.y };
    const trajectory = track ? [{ ...point }] : void 0;
    let vy = action.jump && canJump ? JUMP_FORCE : player.velocityY;
    let vx = player.velocityX, kx = player.knockbackVelocityX, ky = player.knockbackVelocityY;
    let risk = 0, travelCost = 0, benefit = 0, elapsed = 0;
    let firePoint;
    const burst = player.archerBurstRemaining > 0;
    const fireAtMs = burst ? player.archerBurstCooldown ?? 0 : player.attackCooldownRemaining;
    let nextMeleeAt = player.attackCooldownRemaining;
    let nextCounterAt = opponent.attackCooldownRemaining;
    const direction2 = player.isFlying && action.direction === 0 ? player.facingRight ? 1 : -1 : action.direction;
    const approaches = direction2 !== 0 && Math.sign(goal.x - player.x) === direction2;
    const hits = new Uint8Array(paths.length);
    const guided = paths.map((path) => !player.isClone && path.projectile.type === "homing-rocket" ? { ...path.projectile } : void 0);
    const guidedTimes = new Float64Array(paths.length);
    const destroyedGuidedVines = /* @__PURE__ */ new Set();
    const candidatePools = [];
    for (let step = 1; step <= frame.steps; step++) {
      const priorRisk = risk;
      const dt = frame.times[step] - frame.times[step - 1];
      const opponentInRange = !forecast || step === 1 || elapsed + dt <= forecastHorizon + 1e-9;
      const environmentInRange = !environment || step === 1 || elapsed + dt <= environment.horizonMs / 1e3 + 1e-9;
      const projectileInRange = !projectileForecast || step === 1 || elapsed + dt <= projectileForecast.horizonMs / 1e3 + 1e-9;
      elapsed += dt;
      if (chargeMotion && (elapsed - dt) * 1e3 <= chargeMotion.overchargeAt && elapsed * 1e3 > chargeMotion.overchargeAt)
        risk += player.character.attackDamage * (1 + player.damageBoost) * (isOvertime ? 2 : 1) * 3.5;
      const shielding = start.isShielding && (step === 1 || player.mana - 2 * Math.ceil(elapsed * 10) >= 5);
      const shieldAt = { ...point, isShielding: shielding, facingRight: start.facingRight };
      const flying = player.isFlying && elapsed * 1e3 < player.invulnerableDuration;
      const invulnerable = player.isInvulnerable && elapsed * 1e3 < player.invulnerableDuration;
      if (step === 1) {
        point.x = start.x;
        point.y = start.y;
        if (skill && id === "ninja" && !start.isStunned && !start.isFrozen && !player.isSilenced && player.skillCooldownRemaining <= world.deltaTime && player.mana >= player.character.skill.manaCost) {
          point.x = clampPlayerX(point.x + (start.facingRight ? 1 : -1) * NINJA_DASH_DISTANCE);
        }
        vx = start.velocityX;
        vy = start.velocityY;
        kx = start.knockbackVelocityX;
        ky = start.knockbackVelocityY;
      } else {
        const decay = Math.pow(0.9, dt * 1e3 / 16);
        kx = Math.abs(kx) > 10 ? kx * decay : 0;
        ky = Math.abs(ky) > 10 ? ky * decay : 0;
        const motionSpeed = chargeMotion?.speedAt(elapsed * 1e3, dt * 1e3) ?? speed;
        let movement = direction2 * motionSpeed * dt / (flying && (action.jump || action.drop) ? Math.SQRT2 : 1);
        const ice = zones.some((z) => z.type === "blizzard" && now + elapsed * 1e3 - z.createdAt <= z.duration && overlapsPlayer(point, z));
        if (ice) {
          vx = (vx + direction2 * motionSpeed / 75 * 100 * dt) * Math.pow(0.99, dt * 1e3 / 16);
          movement = vx * dt;
        } else vx = 0;
        point.x = clampPlayerX(point.x + (approaches && !flying && !ice && direction2 * (goal.x - point.x) <= Math.abs(movement) ? goal.x - point.x : movement) + kx * dt);
        if (flying) point.y = Math.max(ARENA.padding, Math.min(FLOOR_Y, point.y + (action.jump ? -1 : action.drop ? 1 : 0) * speed * dt / Math.SQRT2 + ky * dt));
        else {
          vy = Math.min(MAX_FALL_SPEED, vy + GRAVITY * dt);
          const next = platformCollision(point, point.y + (vy + ky) * dt, vy + ky, platforms);
          point.y = Math.max(ARENA.padding, Math.min(FLOOR_Y, next.y));
          if (next.isGrounded || point.y >= FLOOR_Y) vy = 0;
        }
      }
      if (environmentInRange && world.sandstormActive && environmentTime("wind", elapsed) * 1e3 < world.sandstormTimer) kx += sandstormImpulse(now + elapsed * 1e3, dt, world.sandstormDirection);
      trajectory?.push({ ...point });
      if ((archerTactics || rangedTactics) && !firePoint && fireAtMs <= (id === "rocketeer" ? 1200 : world.deltaTime * 2) && elapsed * 1e3 >= Math.max(0, fireAtMs)) {
        firePoint = { x: point.x, y: point.y, facingRight: step === 1 ? start.facingRight : action.direction ? action.direction > 0 : start.facingRight, leadMs: Math.max(0, elapsed * 1e3 - world.deltaTime) };
      }
      travelCost += (Math.abs(point.x - goal.x) + Math.abs(point.y - goal.y) * 1.3) / frame.steps;
      const lavaRisk = mapId === "volcano" && point.y >= FLOOR_Y - 1 && !invulnerable ? 1600 / frame.steps : 0;
      risk += lavaRisk;
      if (!invulnerable) {
        if (opponentInRange) risk += opponentLineRisk(opponent, point, targets[step], elapsed, now) / frame.steps;
        if (environmentInRange) {
          for (const zone of zones) if (!(zone.id === clear?.coilId && step >= clear.step) && now + environmentTime(zone.id, elapsed) * 1e3 - zone.createdAt <= zone.duration) risk += hazardRisk(point, environmentPoint(zone, elapsed, step)) / frame.steps;
        }
        if (environmentInRange) for (const strike of warnings) {
          const key = "lightning:" + strike.x + ":" + strike.warningStart;
          const strikeTime = environmentTime(key, elapsed), previousStrikeTime = environmentTime(key, elapsed - dt);
          const strikePoint = environmentPoint({ id: key, x: strike.x, y: 0 }, elapsed);
          const strikeIn = (LIGHTNING_WARNING_MS - (now - strike.warningStart)) / 1e3;
          if (strikeTime >= strikeIn && previousStrikeTime < strikeIn && Math.abs(point.x + PLAYER_SIZE / 2 - strikePoint.x) < LIGHTNING_RADIUS + 8) risk += 240;
        }
        if (projectileInRange && environmentInRange) {
          for (const pool of pools) if (elapsed >= pool.impactTime && (!pool.duration || (elapsed - pool.impactTime) * 1e3 <= pool.duration) && overlapsPlayer(point, pool, 8))
            risk += (pool.damage === void 0 ? 160 : Math.max(160, pool.damage * 120)) / frame.steps;
        }
        for (const pool of candidatePools) if (elapsed >= pool.impactTime && overlapsPlayer(point, pool, 8)) risk += Math.max(160, pool.damage * 120) / frame.steps;
        if (opponentInRange) {
          for (const hitbox of hitboxes) if (now + elapsed * 1e3 - hitbox.createdAt <= hitbox.duration && overlapsPlayer(point, hitbox) && !shieldFacesX({ ...shieldAt, ...point }, hitbox.sourceX ?? opponent.x + PLAYER_SIZE / 2)) risk += 180 / frame.steps;
        }
        if (opponentInRange && opponent.isFlying && opponent.invulnerableDuration > elapsed * 1e3 && Math.hypot(point.x - targets[step].x, point.y - targets[step].y) < 65) risk += 300 / frame.steps;
        else if (opponentInRange && isMelee(opponent.character.id) && opponent.attackCooldownRemaining < elapsed * 1e3 && Math.abs(point.y - targets[step].y) < PLAYER_SIZE && Math.abs(point.x - targets[step].x) < opponent.character.attackRange + 15 && !shieldFacesX({ ...shieldAt, ...point }, targets[step].x + PLAYER_SIZE / 2)) risk += (isMelee(id) && !lowHealth ? 8 : 30) / frame.steps;
        if (opponentInRange && isMelee(id) && player.attackCooldownRemaining > elapsed * 1e3) {
          const counter = meleeOpportunityAt(
            {
              ...opponent,
              ...targets[step],
              isStunned: opponent.isStunned && opponent.stunDuration > elapsed * 1e3,
              isFrozen: opponent.isFrozen && opponent.frozenDuration > elapsed * 1e3
            },
            {
              ...player,
              ...shieldAt,
              ...point,
              isEvading: player.isEvading && player.evadeDuration > elapsed * 1e3
            },
            elapsed * 1e3,
            nextCounterAt
          );
          if (counter !== null) {
            nextCounterAt = counter;
            risk += opponent.character.attackDamage * (isOvertime ? 4 : 2);
          }
        }
        for (let index = 0; index < paths.length; index++) {
          const path = paths[index], p = path.projectile;
          const phase = path.returning[step] ? 2 : 1;
          const homing = guided[index];
          if ((homing ? now + Math.max(0, elapsed - frame.times[1]) * 1e3 - p.createdAt > p.lifetime || !projectileInRange : step > path.endStep) || hits[index] & phase || p.type === "bat" && (phase === 2 ? p.hasHitReturn : p.hasHitForward)) continue;
          if (p.type === "bat" && path.coilContacts.some((contact) => contact.step === step)) continue;
          let x0 = path.x[step - 1], x1 = path.x[step], y0 = path.y[step - 1], y1 = path.y[step];
          if (homing) {
            const error2 = path.forecastError;
            const before = projectileForecast && error2 ? forecastPoint(homing, projectileForecast, error2, elapsed - dt) : homing;
            x0 = before.x;
            y0 = before.y;
            const sampleTime = projectileForecast && error2 && projectileForecast.horizonMs > 0 ? forecastTime(projectileForecast, error2, elapsed) : elapsed;
            stepProjectileMotion(homing, world.players[homing.ownerId - 1], now + Math.max(0, sampleTime - frame.times[1]) * 1e3, sampleTime - guidedTimes[index], { ...point, isInvisible: player.isInvisible });
            guidedTimes[index] = sampleTime;
            const after = projectileForecast && error2 ? forecastPoint(homing, projectileForecast, error2, elapsed) : homing;
            x1 = after.x;
            y1 = after.y;
            let contact = Infinity;
            if (environmentInRange) for (const vine of frame.vines) {
              if (!destroyedGuidedVines.has(vine.id) && now + environmentTime(vine.id, elapsed) * 1e3 - vine.createdAt <= vine.duration) {
                const time = getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, environmentPoint(vine, elapsed));
                if (time !== null && time < contact) contact = time;
              }
            }
            const body = getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, { ...point, width: PLAYER_SIZE, height: PLAYER_SIZE }) ?? Infinity;
            const outside = x1 + p.width < 0 || x1 > ARENA.width || y1 + p.height < 0 || y1 > ARENA.height;
            if (contact < body || outside && body === Infinity) {
              if (contact < body) for (const vine of frame.vines) {
                if (getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, environmentPoint(vine, elapsed)) === contact)
                  destroyedGuidedVines.add(vine.id);
              }
              if (p.isNapalm) {
                const poolSize = p.explosionRadius * 2;
                candidatePools.push({
                  x: x0 + (x1 - x0) * (contact === Infinity ? 1 : contact) + p.width / 2 - poolSize / 2,
                  y: y0 + (y1 - y0) * (contact === Infinity ? 1 : contact) + p.height / 2 - poolSize / 2,
                  width: poolSize,
                  height: poolSize,
                  impactTime: elapsed,
                  damage: p.firePoolDamage ?? p.damage * 0.1
                });
              }
              hits[index] |= phase;
              continue;
            }
            const coil = environmentInRange && findProjectileCoilContact({ ...homing, x: x1, y: y1 }, frame.coilSnapshots.get(step) ?? [], { x: x0, y: y0 });
            if (coil) {
              if (p.isNapalm) {
                const contact2 = getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, coil) ?? 1;
                const size = Math.max(p.explosionRadius, p.width / 2, p.height / 2) * 2;
                candidatePools.push({
                  x: Math.max(coil.x, Math.min(x0 + (x1 - x0) * contact2 + p.width / 2, coil.x + coil.width)) - size / 2,
                  y: Math.max(coil.y, Math.min(y0 + (y1 - y0) * contact2 + p.height / 2, coil.y + coil.height)) - size / 2,
                  width: size,
                  height: size,
                  impactTime: elapsed,
                  damage: p.firePoolDamage ?? p.damage * 0.1
                });
              }
              hits[index] = 3;
              continue;
            }
          }
          if (Math.max(x0, x1) + p.width < point.x || Math.min(x0, x1) > point.x + PLAYER_SIZE || Math.max(y0, y1) + p.height < point.y || Math.min(y0, y1) > point.y + PLAYER_SIZE) continue;
          if (checkProjectileCollision({ x: x1, y: y1, width: p.width, height: p.height }, { x: x0, y: y0 }, { ...point, width: PLAYER_SIZE, height: PLAYER_SIZE })) {
            if (shieldFacesX({ ...shieldAt, ...point }, x0 + p.width / 2)) {
              hits[index] = 3;
              continue;
            }
            const sustained = p.isNapalm ? (p.burnDamage ?? p.damage * 0.075) * 12 + (p.firePoolDamage ?? p.damage * 0.1) * 10 : 0;
            risk += (100 + (p.damage + sustained) * (isOvertime ? 4 : 2)) * (1 - elapsed * 0.4);
            hits[index] |= phase;
          }
        }
      }
      if (step > 1 && prediction < 1) risk = priorRisk + lavaRisk + (risk - priorRisk - lavaRisk) * prediction;
      if (environmentInRange) {
        for (const zone of frame.souls) if (now + environmentTime(zone.id, elapsed) * 1e3 - zone.createdAt <= zone.duration && overlapsPlayer(point, environmentPoint(zone, elapsed))) benefit += ((1 - player.health / player.maxHealth) * 14 + (1 - player.mana / player.maxMana) * 6) * traits.recovery / frame.steps;
      }
      const shieldFront = opponent.isShielding && (point.x - targets[step].x) * (opponent.facingRight ? 1 : -1) > 0;
      if (opponentInRange && isMelee(id)) {
        const attackPoint = step === 1 ? start : point;
        const next = meleeOpportunityAt(
          { ...player, ...attackPoint, facingRight: start.facingRight },
          { ...opponent, ...targets[step] },
          elapsed * 1e3,
          nextMeleeAt
        );
        if (next !== null) {
          nextMeleeAt = next;
          benefit += player.character.attackDamage * 1.3 * traits.aggression;
        }
      } else if (!rangedTactics && opponentInRange && !opponent.isInvulnerable && !opponent.isEvading && !shieldFront && player.attackCooldownRemaining <= elapsed * 1e3 && Math.abs(point.y - targets[step].y) < 30 && Math.abs(point.x - targets[step].x) < (id === "hunter" ? 275 : player.character.attackRange)) benefit += player.character.attackDamage * (player.napalmDuration > elapsed * 1e3 ? 2.5 : 1.3) * traits.aggression / frame.steps;
      if (mapId === "graveyard") risk += Math.max(0, FLOOR_Y - point.y) / 4e3 / frame.steps;
    }
    if (rangedTactics && !player.isFlying) risk += rangedLandingPenalty(frame, point, vy);
    if (mapId === "volcano" && !player.isFlying && vy > 0 && !platforms.some((p) => p.id !== "ground" && p.y >= point.y + PLAYER_SIZE && point.x + PLAYER_SIZE > p.x && point.x < p.x + p.width)) risk += 130;
    const noise = sampleNoise && parameters.noise > 0 && options ? gaussian(options.random) * parameters.noise : 0;
    return { action, risk, benefit, noise, trajectory, firePoint, score: risk * (lowHealth ? 1.4 : 1) * traits.defense + travelCost * (strategy === "escape" || strategy === "flank" ? 0.28 : 0.16) - benefit + (action.jump ? 7 : 0) + (action.drop ? 3 : 0) + (action.direction ? 0.5 : 0) + noise };
  }
  const candidates = [];
  for (const direction2 of [0, -1, 1]) {
    candidates.push({ direction: direction2, jump: false, drop: false });
    if (canJump || player.isFlying) candidates.push({ direction: direction2, jump: true, drop: false });
    if (player.isFlying || currentPlatform?.type === "one-way" && (goal.y > player.y + 40 || strategy === "escape") && !player.isJumping) candidates.push({ direction: direction2, jump: false, drop: true });
  }
  const evaluated = candidates.map((action) => evaluate(action));
  let best = evaluated.reduce((a, b) => a.score <= b.score ? a : b);
  const priorMovement = previous?.movement;
  const sameMovementGoal = previous?.goal && memory.goal && previous.strategy === strategy && Math.hypot(previous.goal.x - memory.goal.x, previous.goal.y - memory.goal.y) < 20;
  const forcedMovement = player.rootDuration > 0 || player.isEvading || player.isDashing || player.isFlying || Math.abs(player.knockbackVelocityX) > 1 || Math.abs(player.knockbackVelocityY) > 1;
  if (priorMovement && priorMovement.direction && best.action.direction === -priorMovement.direction && now >= priorMovement.selectedAt && now - priorMovement.selectedAt < 100 && !forcedMovement && sameMovementGoal) {
    const retained = evaluated.find((c) => c.action.direction === priorMovement.direction && c.action.jump === best.action.jump && c.action.drop === best.action.drop);
    if (retained && retained.score <= best.score + 1 && retained.risk <= best.risk && retained.benefit >= best.benefit) best = retained;
  }
  let selectedArcherShot;
  const rangedShots = rangedTactics ? createRangedShots(frame, player, opponent, targetAt) : void 0;
  if (rangedShots && strategy !== "escape" && !opponent.isInvulnerable && !opponent.isEvading) {
    const original = best;
    const alternatives = [.../* @__PURE__ */ new Set([
      best,
      evaluated.find((c) => c.action.direction === 0 && c.action.jump === best.action.jump && c.action.drop === best.action.drop),
      evaluated.find((c) => c.action.direction === toward && c.action.jump === best.action.jump && c.action.drop === best.action.drop)
    ])];
    let selectedScore = Infinity;
    for (const candidate of alternatives) {
      if (!candidate?.firePoint || candidate.risk > original.risk + 1 || mapId === "volcano" && candidate.firePoint.y >= FLOOR_Y - 1) continue;
      const point = candidate.firePoint;
      const enemyAtFire = targetAt((point.leadMs + world.deltaTime) / 1e3);
      const aims = point.facingRight === enemyAtFire.x >= point.x;
      const scatter = id === "hunter" && aims ? rangedShots.scatter(point) : void 0;
      const rocket = id === "rocketeer" && aims ? rangedShots.rocket(point, false, point.leadMs) : void 0;
      const damage = scatter?.damage ?? (rocket === "target" ? player.character.attackDamage : 0);
      const clear = scatter?.vines ?? (rocket === "vine" ? 1 : 0);
      const score = candidate.score - (damage * 1.3 + clear * 3) * traits.aggression * parameters.character / 100 / (1 + point.leadMs / player.character.attackCooldown);
      if (score < selectedScore) {
        selectedScore = score;
        best = candidate;
      }
      if (candidate === original && damage > 0) break;
    }
  }
  const archerShots = /* @__PURE__ */ new Map();
  if (archerTactics && strategy !== "escape" && !opponent.isInvulnerable && !opponent.isEvading) {
    const alternatives = [
      best,
      evaluated.find((candidate) => candidate.action.direction === 0 && candidate.action.jump === best.action.jump && candidate.action.drop === best.action.drop),
      evaluated.find((candidate) => candidate.action.direction === toward && candidate.action.jump === best.action.jump && candidate.action.drop === best.action.drop)
    ].filter((candidate) => candidate !== void 0);
    const seen = /* @__PURE__ */ new Set();
    let selectedScore = best.score;
    for (const candidate of alternatives) {
      if (seen.has(candidate) || !candidate.firePoint || candidate.risk > best.risk + 5) continue;
      seen.add(candidate);
      const { leadMs, ...origin } = candidate.firePoint;
      const shot = archerShotOutcome(frame, player, opponent, origin, leadMs, targetAt, player.archerBurstRemaining > 0);
      archerShots.set(`${candidate.action.direction}:${candidate.action.jump}:${candidate.action.drop}`, shot);
      const score = candidate.score - (shot.kind === "enemy" ? shot.damage * 1.3 * traits.aggression * parameters.character / 100 : 0);
      if (score < selectedScore || candidate === best) {
        selectedScore = score;
        best = candidate;
        selectedArcherShot = shot;
      }
      if (candidate === alternatives[0] && (shot.kind === "enemy" || shot.kind === "vine")) break;
    }
  }
  const chosen = { ...best.action };
  const threatened = evaluated[0].risk > 35;
  const advanceRisk = Math.min(...evaluated.filter((c) => c.action.direction === toward).map((c) => c.risk));
  const allowLongRange = !isMelee(id) && (mapId === "volcano" || zones.length > 0 || warnings.length > 0) && advanceRisk > best.risk + 20;
  memory.rangedHold = allowLongRange;
  let facingTarget = chosen.direction === toward || chosen.direction === 0 && player.facingRight === (toward === 1);
  if (!facingTarget && chosen.direction === 0 && !threatened && strategy !== "escape" && (strategy !== "flank" || !shieldFacesX(opponent, player.x + PLAYER_SIZE / 2))) {
    const turn = evaluated.find((c) => c.action.direction === toward && c.action.jump === chosen.jump && c.action.drop === chosen.drop);
    if (turn.risk <= best.risk + 1) {
      chosen.direction = toward;
      facingTarget = true;
      if (archerTactics) selectedArcherShot = archerShots.get(`${turn.action.direction}:${turn.action.jump}:${turn.action.drop}`);
    }
  }
  let combat = chooseCombat(
    frame,
    player,
    opponent,
    model,
    chosen,
    facingTarget,
    threatened,
    strategy,
    targetAt,
    allowLongRange,
    options,
    selectedArcherShot,
    rangedShots
  );
  let coupledRisk;
  let coilDecision;
  const coilId = id === "hunter" ? singleCoilSurvivalContext(frame, player) : void 0;
  if (combat.alternatives.length > 1 || coilId) {
    const variants = combat.alternatives.map((proposal) => {
      const motion = evaluate(proposal.action, proposal.skill, false, proposal.coilClear, !!coilId);
      const movementNoise = evaluated.find((c) => c.action.direction === proposal.action.direction && c.action.jump === proposal.action.jump && c.action.drop === proposal.action.drop)?.noise ?? best.noise;
      return { proposal, motion, score: motion.score + movementNoise - proposal.castValue };
    });
    const ordinary = variants.filter((v, index) => index === 0 || !v.proposal.coilClear);
    let selected = ordinary.reduce((a, b) => a.score <= b.score ? a : b);
    if (id === "scientist" && !player.isChargingSkill && combat.skill) {
      const starting = variants[0], waiting = variants.find((v) => !v.proposal.skill);
      selected = waiting && traits.defense > 0 && waiting.motion.risk < starting.motion.risk ? waiting : starting;
    }
    if (coilId && selected.motion.trajectory) {
      const before = coilExposure(frame, player, coilId, selected.motion.trajectory, selected.proposal.coilClear);
      if (!before.uncertain && before.lethalAtMs !== void 0 && player.attackCooldownRemaining > before.lethalAtMs) {
        const escapes = evaluated.map((candidate) => {
          const motion = evaluate(candidate.action, false, false, void 0, true);
          const exposure = coilExposure(frame, player, coilId, motion.trajectory ?? []);
          const proposal = { action: candidate.action, attack: false, skill: false, castValue: 0 };
          return { proposal, motion, exposure, score: motion.score + candidate.noise };
        }).filter((v) => !v.exposure.uncertain && v.exposure.lethalAtMs === void 0);
        const clears = variants.filter((v) => v.proposal.coilClear && v.motion.trajectory).map((v) => ({
          ...v,
          exposure: coilExposure(frame, player, coilId, v.motion.trajectory ?? [], v.proposal.coilClear)
        })).filter((v) => !v.exposure.uncertain && v.exposure.lethalAtMs === void 0 && !v.exposure.blastContact);
        const safe = escapes.length ? escapes : clears;
        if (safe.length) {
          const saved = safe.reduce((a, b) => a.score <= b.score ? a : b);
          selected = saved;
          coilDecision = {
            coilId,
            reason: saved.proposal.skill ? "clear-to-survive" : "escape",
            predictedDamageBefore: before.damage,
            predictedDamageAfter: saved.exposure.damage,
            manaCost: saved.proposal.skill ? player.character.skill.manaCost : 0,
            lethalAtMs: before.lethalAtMs
          };
        }
      }
      if (!coilDecision && selected.proposal.coilClear && selected.motion.trajectory) {
        const held = coilExposure(frame, player, coilId, selected.motion.trajectory);
        const cleared = coilExposure(frame, player, coilId, selected.motion.trajectory, selected.proposal.coilClear);
        if (!held.uncertain && held.lethalAtMs !== void 0 && !cleared.uncertain && cleared.lethalAtMs === void 0 && !cleared.blastContact) coilDecision = {
          coilId,
          reason: "clear-to-survive",
          predictedDamageBefore: held.damage,
          predictedDamageAfter: cleared.damage,
          manaCost: player.character.skill.manaCost,
          lethalAtMs: held.lethalAtMs
        };
      }
    }
    combat = { ...combat, ...selected.proposal };
    coupledRisk = selected.motion.risk;
  }
  const finalAction = combat.action;
  const changedMovement = finalAction.direction !== best.action.direction || finalAction.jump !== best.action.jump || finalAction.drop !== best.action.drop;
  const changedSkillMotion = id === "gladiator" && combat.skill !== player.isShielding || id === "ninja" && combat.skill || id === "scientist" && (combat.skill || player.isChargingSkill);
  const finalRisk = coupledRisk ?? (changedSkillMotion ? evaluate(finalAction, combat.skill, false).risk : changedMovement ? evaluated.find((c) => c.action.direction === finalAction.direction && c.action.jump === finalAction.jump && c.action.drop === finalAction.drop)?.risk ?? evaluate(finalAction, combat.skill, false).risk : best.risk);
  const compensate = player.isHacked && (parameters.controlAdaptation === 100 || (options?.random() ?? 0) < parameters.controlAdaptation / 100);
  const direction = compensate ? -finalAction.direction : finalAction.direction;
  const jump = compensate ? finalAction.drop : finalAction.jump, drop = compensate ? finalAction.jump : finalAction.drop;
  if (player.id === 2) {
    keys.arrowLeft = direction < 0;
    keys.arrowRight = direction > 0;
    keys.arrowUp = jump;
    keys.arrowDown = drop;
    keys.shift = combat.attack;
    keys.enter = combat.skill;
    keys.backslash = combat.ultimate;
  } else {
    keys.a = direction < 0;
    keys.d = direction > 0;
    keys.w = jump;
    keys.s = drop;
    keys.f = combat.attack;
    keys.g = combat.skill;
    keys.h = combat.ultimate;
  }
  memory.lastKeys = keys;
  memory.movement = !forcedMovement && finalAction.direction === best.action.direction && !changedSkillMotion ? {
    direction: best.action.direction,
    score: best.score,
    goalSignature: memory.goalSignature,
    selectedAt: priorMovement?.direction === best.action.direction && sameMovementGoal ? priorMovement.selectedAt : now
  } : void 0;
  if (diagnosePosition) {
    let forecastLanding;
    let departed = !opponent.isGrounded;
    for (let step = 1; step <= frame.steps && frame.times[step] <= forecastHorizon; step++) {
      const point = targetAt(frame.times[step]), platform = support(point, platforms);
      if (!platform) departed = true;
      else if (departed) {
        forecastLanding = {
          x: point.x,
          y: point.y,
          timeMs: frame.times[step] * 1e3,
          platformId: platform.id,
          confidence: point.confidence
        };
        break;
      }
    }
    diagnosePosition({
      now,
      strategy,
      self: { x: player.x, y: player.y, platformId: currentPlatform?.id },
      opponent: { x: opponent.x, y: opponent.y, platformId: support(opponent, platforms)?.id },
      goal: { ...goal, platformId: support(goal, platforms)?.id },
      forecastLanding,
      patterns: {
        samples: model.samples.length,
        jumps: model.jumpCount,
        jumpCadences: model.jumpCadenceCount,
        reactions: model.reactionCount,
        reactionJumps: model.reactionJump,
        turns: model.turnCount
      },
      executed: { action: { ...finalAction }, attack: combat.attack, skill: combat.skill, risk: finalRisk },
      movementCandidates: evaluated.map((candidate) => ({
        action: { ...candidate.action },
        risk: candidate.risk,
        benefit: candidate.benefit,
        score: candidate.score
      })),
      ...rangedShots ? { rangedWork: { movementEvaluations, ...rangedShots.work() } } : {}
    });
  }
  return coilDecision ? { keys, memory, risk: finalRisk, coilDecision } : { keys, memory, risk: finalRisk };
}

// src/hooks/ai/estimation.ts
function estimateNumber(value, config, random, scale = 1, signed = false) {
  if (config.mode !== "estimated") return value;
  const noisy = value * (1 + (config.errorPercent > 0 && value !== 0 ? (random() * 2 - 1) * config.errorPercent / 100 : 0));
  const step = config.rounding * scale;
  const result = step > 0 ? Math.round(noisy / step) * step : noisy;
  return signed ? result : Math.max(0, result);
}

// src/hooks/ai/perception.ts
var createPerceptionMemory = () => ({ traps: [] });
var tenthSecond = (ms) => Math.max(0, Math.round(ms / 100) * 100);
var durations = {
  "fire-pool": 4e3,
  "toxic-pool": 3200,
  "tesla-coil": 3e4,
  "electric-explosion": 500,
  "bear-trap": 1e4,
  blizzard: 5e3,
  "fire-ring": 5e3,
  "packet-block-zone": 5e3
};
function visiblePlayer(raw, world, previous, parameters, random, inferred, observerId) {
  const now = world.now;
  const character = raw.character ? CHARACTERS[raw.character.id] : null;
  const old = previous?.players[raw.id - 1];
  const dt = previous ? (now - previous.now) / 1e3 : 0;
  const estimate = parameters.estimation.movement.mode === "estimated";
  const p = createInitialPlayer(raw.id, character);
  p.createdAt = now;
  p.lastGroundedTime = now;
  p.x = raw.x;
  p.y = raw.y;
  p.facingRight = raw.facingRight;
  p.isGrounded = world.platforms.some((s) => Math.abs(p.y + PLAYER_SIZE - s.y) < 2 && p.x + PLAYER_SIZE > s.x && p.x < s.x + s.width);
  p.isJumping = !p.isGrounded;
  p.lastGroundedTime = p.isGrounded ? now : old?.lastGroundedTime ?? now - 1e3;
  if (estimate && dt > 0 && dt <= 1.1 && old) {
    p.velocityX = (p.x - old.x) / dt;
    p.velocityY = (p.y - old.y) / dt;
  }
  const own = raw.id === observerId;
  if (own || parameters.information.health) {
    p.health = Math.floor(raw.health);
    p.maxHealth = raw.maxHealth;
  }
  if (own || parameters.information.mana) {
    p.mana = Math.floor(raw.mana);
    p.maxMana = raw.maxMana;
  }
  p.isAttacking = raw.isAttacking;
  p.isUsingSkill = raw.isUsingSkill;
  p.isUsingUltimate = raw.isUsingUltimate;
  if (own || parameters.information.skillCooldowns) {
    const cooldown = character?.skill.cooldown ?? 0;
    p.skillCooldownRemaining = cooldown ? Math.round(raw.skillCooldownRemaining / cooldown * 100) / 100 * cooldown : 0;
  }
  p.attackCooldownRemaining = parameters.estimation.cooldowns.mode === "estimated" ? p.isAttacking && !old?.isAttacking ? character?.attackCooldown ?? 0 : Math.max(0, (old?.attackCooldownRemaining ?? 0) - dt * 1e3) : 0;
  if (own || parameters.information.statuses) {
    for (const key of ["isShielding", "isPoisoned", "isSlowed", "isStunned", "isInvisible", "isFrozen", "isBurning", "isMarked", "isSilenced", "isHacked", "isFlying", "isDashing"]) p[key] = raw[key];
    for (const key of ["poisonDuration", "slowDuration", "stunDuration", "invisibleDuration", "frozenDuration", "burnDuration", "buffDuration", "regenDuration", "mageUltimateDuration", "napalmDuration", "markDuration", "hunterFocusedDuration", "silenceDuration", "hackedDuration", "invulnerableDuration"]) p[key] = tenthSecond(raw[key] ?? 0);
    p.rootDuration = raw.rootDuration > 0 ? 100 : 0;
    p.freezeGauge = raw.freezeGauge;
    p.dodgesRemaining = raw.dodgesRemaining;
    p.poisonArrowsRemaining = raw.poisonArrowsRemaining;
    p.archerBurstRemaining = raw.archerBurstRemaining ?? 0;
    p.isInvulnerable = p.invulnerableDuration > 0 && (p.isFlying || character?.id !== "reaper");
    p.isChargingSkill = raw.isChargingSkill;
    if (p.isChargingSkill) {
      const ratio = Math.round(Math.min(1, (now - (raw.skillChargeStartTime ?? now)) / 1750) * 50) / 50;
      p.skillChargeStartTime = ratio < 1 ? now - ratio * 1750 : old?.skillChargeStartTime ?? now - 1750;
    }
    if (parameters.estimation.effects.mode === "estimated") {
      p.slowAmount = p.isSlowed ? 0.33 : 0;
      p.speedBoost = p.isInvisible ? 0.5 : character?.id === "gladiator" && p.buffDuration > 0 ? 0.25 : 0;
      p.damageBoost = p.buffDuration > 0 || p.isInvisible || p.mageUltimateDuration > 0 ? 0.3 : 0;
      if (character?.id === "gladiator" && p.buffDuration > 0) {
        p.damageBoost = 0.33;
        p.damageReduction = 0.2;
        p.healthRegen = p.maxHealth * 0.03;
      }
      if (p.isFlying && character?.id === "reaper") p.speedBoost = 0.7;
      p.markOwnerId = p.isMarked ? raw.id === 1 ? 2 : 1 : void 0;
    }
  }
  const timers = ["poisonDuration", "slowDuration", "stunDuration", "invisibleDuration", "frozenDuration", "burnDuration", "buffDuration", "regenDuration", "mageUltimateDuration", "napalmDuration", "rootDuration", "invulnerableDuration", "evadeDuration", "markDuration", "hunterFocusedDuration", "silenceDuration", "hackedDuration", "archerBurstCooldown"];
  if (!own && !parameters.information.attackCooldowns) p.attackCooldownRemaining = 0;
  if (!own && !parameters.information.statusTimers) {
    for (const key of timers) p[key] = 0;
    p.skillChargeStartTime = p.isChargingSkill ? now : void 0;
  }
  if (estimate && old && dt > 0 && dt <= 1.1) {
    const normalSpeed = p.isStunned || p.isFrozen || p.rootDuration > 0 ? 0 : playerMoveSpeed(p, now);
    p.knockbackVelocityX = Math.sign(p.velocityX) * Math.max(0, Math.abs(p.velocityX) - normalSpeed);
    const hit = p.health < old.health || p.isStunned && !old.isStunned;
    const vertical = old.isGrounded ? 0 : Math.min(MAX_FALL_SPEED, old.velocityY + GRAVITY * dt);
    p.knockbackVelocityY = hit ? p.velocityY - vertical : (old.knockbackVelocityY ?? 0) * Math.pow(0.9, dt * 1e3 / 16);
    p.velocityX -= p.knockbackVelocityX;
    p.velocityY -= p.knockbackVelocityY;
  }
  inferred.push({ ...p });
  for (const key of ["velocityX", "velocityY", "knockbackVelocityX", "knockbackVelocityY"]) {
    const e = parameters.estimation.movement;
    p[key] = e.mode === "exact" ? raw[key] : estimateNumber(p[key], e, random, 1, true);
  }
  if (parameters.estimation.movement.mode === "exact") {
    p.isGrounded = raw.isGrounded;
    p.isJumping = raw.isJumping;
    p.lastGroundedTime = raw.lastGroundedTime;
    p.canDoubleJump = raw.canDoubleJump;
  }
  const cooldowns = parameters.estimation.cooldowns;
  for (const key of ["attackCooldownRemaining", "skillCooldownRemaining"]) p[key] = cooldowns.mode === "exact" ? raw[key] : estimateNumber(p[key], cooldowns, random);
  const duration = parameters.estimation.durations;
  for (const key of timers) p[key] = duration.mode === "exact" ? raw[key] : estimateNumber(p[key] ?? 0, duration, random);
  if (duration.mode === "exact" && (own || parameters.information.statuses && parameters.information.statusTimers)) {
    p.lastHitByIceMage = raw.lastHitByIceMage;
    p.lastFreezeGaugeDecay = raw.lastFreezeGaugeDecay;
  }
  if (p.isChargingSkill) p.skillChargeStartTime = duration.mode === "exact" ? raw.skillChargeStartTime : now - estimateNumber(now - (p.skillChargeStartTime ?? now), duration, random);
  const effects = parameters.estimation.effects;
  for (const key of ["slowAmount", "speedBoost", "damageBoost", "damageReduction", "healthRegen"]) p[key] = effects.mode === "exact" ? raw[key] : estimateNumber(p[key], effects, random, key === "healthRegen" ? p.maxHealth / 100 : 0.01);
  if (effects.mode === "exact") {
    p.markOwnerId = raw.markOwnerId;
    p.burnOwner = raw.burnOwner;
    p.burnDamagePerTick = raw.burnDamagePerTick;
  }
  if (parameters.estimation.properties.mode === "exact") {
    p.isEvading = raw.isEvading;
    p.isInvulnerable = raw.isInvulnerable;
  }
  const allExact = Object.values(parameters.estimation).every((e) => e.mode === "exact");
  if ((own || parameters.information.health) && allExact) p.health = raw.health;
  if ((own || parameters.information.mana) && allExact) p.mana = raw.mana;
  if (!own && !parameters.information.attackCooldowns) p.attackCooldownRemaining = 0;
  if (!own && !parameters.information.skillCooldowns) p.skillCooldownRemaining = 0;
  if (!own && !parameters.information.statusTimers) {
    for (const key of timers) p[key] = 0;
    p.skillChargeStartTime = p.isChargingSkill ? now : void 0;
  }
  if (!own && !parameters.information.statuses) {
    const clean = createInitialPlayer(raw.id, character);
    for (const key of ["isShielding", "isPoisoned", "isSlowed", "isStunned", "isInvisible", "isFrozen", "isBurning", "isMarked", "isSilenced", "isHacked", "isFlying", "isDashing", "isInvulnerable", "isEvading", "isChargingSkill"]) p[key] = clean[key];
    for (const key of ["slowAmount", "speedBoost", "damageBoost", "damageReduction", "healthRegen", "freezeGauge", "dodgesRemaining", "poisonArrowsRemaining", "archerBurstRemaining", "burnDamagePerTick"]) p[key] = clean[key];
    p.markOwnerId = void 0;
    p.burnOwner = null;
    p.skillChargeStartTime = void 0;
  }
  return p;
}
function visibleProjectile(p, world, previous, parameters, random) {
  const old = previous?.projectiles.find((s) => s.id === p.id);
  const dt = previous ? (world.now - previous.now) / 1e3 : 0;
  const speeds = {
    arrow: 1e3,
    "poison-arrow": 1e3,
    fireball: 780,
    "large-fireball": 750,
    flask: 640,
    "electric-orb": 850,
    meteor: 750,
    bullet: 1250,
    "super-bullet": 1562.5,
    bat: 550,
    snowball: 700,
    "large-snowball": 920,
    "blizzard-stone": 600,
    net: 750,
    "hacker-missile": 800,
    hacking: 0,
    rocket: ROCKET_SPEED,
    "homing-rocket": HOMING_ROCKET_SPEED
  };
  const estimate = parameters.estimation.properties.mode === "estimated";
  const angle = ["arrow", "poison-arrow", "bat", "rocket", "homing-rocket", "bullet", "super-bullet"].includes(p.type) ? Math.atan2(p.velocityY, p.velocityX) : world.players[p.ownerId - 1].facingRight ? 0 : Math.PI;
  const velocityX = estimate ? old && dt > 0 ? (p.x - old.x) / dt : Math.cos(angle) * speeds[p.type] : 0;
  const velocityY = estimate ? old && dt > 0 ? (p.y - old.y) / dt : Math.sin(angle) * speeds[p.type] : 0;
  const gravity = estimate ? p.type === "arrow" || p.type === "poison-arrow" ? 190 : p.type === "flask" ? 220 : p.type === "net" ? 325 : p.type === "blizzard-stone" ? 600 : 0 : 0;
  const lifetime = p.type === "bullet" || p.type === "super-bullet" ? 240 : p.type === "bat" ? 3600 : p.type === "large-snowball" ? 1400 : p.type === "net" ? 3500 : 3e3;
  const observed = {
    id: p.id,
    type: p.type,
    ownerId: p.ownerId,
    x: p.x,
    y: p.y,
    width: p.width,
    height: p.height,
    velocityX,
    velocityY,
    gravity,
    hasGravity: gravity > 0,
    damage: world.players[p.ownerId - 1].character ? CHARACTERS[world.players[p.ownerId - 1].character.id].attackDamage : 10,
    createdAt: old?.createdAt ?? world.now,
    lifetime,
    isExplosive: ["fireball", "large-fireball", "electric-orb", "meteor", "flask", "rocket", "homing-rocket"].includes(p.type),
    explosionRadius: ["rocket", "homing-rocket"].includes(p.type) ? ROCKET_EXPLOSION_RADIUS : 50,
    isPoisonous: p.type === "poison-arrow",
    poisonDuration: 5e3,
    slowAmount: 0,
    slowDuration: 0,
    stunDuration: 0,
    knockback: 0,
    createsFirePool: p.type === "large-fireball" || p.type === "flask" || p.isNapalm === true,
    firePoolDuration: 4e3,
    canBeDeflected: !["large-fireball", "electric-orb", "bat", "net", "meteor"].includes(p.type),
    isReturning: p.type === "bat",
    returnPhase: estimate && old && Math.sign(velocityX) !== Math.sign(old.velocityX) ? "returning" : old?.returnPhase ?? "outbound",
    damageAccumulated: 0,
    hasHitForward: false,
    hasHitReturn: false,
    lastHitTime: {},
    chargeLevel: p.type === "electric-orb" ? Math.round((p.chargeLevel ?? 0) * 10) / 10 : void 0,
    isHackUltimate: p.type === "hacking",
    isNapalm: p.isNapalm === true
  };
  if (p.type === "rocket" || p.type === "homing-rocket") {
    observed.initialSpeed = speeds[p.type];
    observed.flightTimeMs = Math.min(ROCKET_ACCELERATION_MS, Math.max(
      0,
      (Math.hypot(velocityX, velocityY) / speeds[p.type] - 1) / (ROCKET_MAX_SPEED_FACTOR - 1) * ROCKET_ACCELERATION_MS
    ));
    if (observed.isNapalm) {
      observed.firePoolDamage = observed.damage * 0.1;
      observed.burnDamage = observed.damage * 0.075;
    }
  }
  const properties = parameters.estimation.properties;
  for (const key of ["velocityX", "velocityY", "gravity", "damage", "explosionRadius", "knockback", "slowAmount", "damageAccumulated", "chargeLevel"]) {
    const base = key === "velocityX" || key === "velocityY" ? speeds[p.type] : key === "gravity" ? gravity : observed[key] ?? 0;
    observed[key] = properties.mode === "exact" ? p[key] : estimateNumber(observed[key] ?? 0, properties, random, Math.max(1, Math.abs(base)) / 100, key === "velocityX" || key === "velocityY");
  }
  if (properties.mode === "exact") {
    observed.initialSpeed = p.initialSpeed;
    observed.flightTimeMs = p.flightTimeMs;
    observed.firePoolDamage = p.firePoolDamage;
    observed.burnDamage = p.burnDamage;
    observed.hasGravity = p.hasGravity;
    observed.isExplosive = p.isExplosive;
    observed.isPoisonous = p.isPoisonous;
    observed.createsFirePool = p.createsFirePool;
    observed.canBeDeflected = p.canBeDeflected;
    observed.isReturning = p.isReturning;
    observed.returnPhase = p.returnPhase;
    observed.hasHitForward = p.hasHitForward;
    observed.hasHitReturn = p.hasHitReturn;
    observed.isSwapMissile = p.isSwapMissile;
    observed.lastHitTime = { ...p.lastHitTime };
    observed.hitCoilIds = p.hitCoilIds && [...p.hitCoilIds];
  }
  const duration = parameters.estimation.durations;
  for (const key of ["lifetime", "poisonDuration", "slowDuration", "stunDuration", "firePoolDuration"]) observed[key] = duration.mode === "exact" ? p[key] : estimateNumber(observed[key], duration, random);
  if (duration.mode === "exact") observed.createdAt = p.createdAt;
  return observed;
}
function perceiveWorld(world, parameters, memory, observationTime = world.now, random = () => 0.5, observerId = 2) {
  const inferred = [];
  const players = [
    visiblePlayer(world.players[0], world, memory.last, parameters, random, inferred, observerId),
    visiblePlayer(world.players[1], world, memory.last, parameters, random, inferred, observerId)
  ];
  const projectiles = parameters.information.projectiles ? world.projectiles.filter((p) => p.type !== "hacking" || parameters.hiddenAttacks === "exact").map((p) => visibleProjectile(p, world, memory.last, parameters, random)) : [];
  const remembers = parameters.hidden === "temporary" || parameters.hidden === "remembered";
  const traps = parameters.information.hazards && remembers ? memory.traps.filter((t) => observationTime < t.expiresAt && (parameters.hidden !== "temporary" || observationTime - t.lastSeenAt < parameters.hiddenMemoryMs)).map((t) => ({ ...t, zone: { ...t.zone } })) : [];
  const hazards = [];
  if (parameters.information.hazards) for (const z of world.hazardZones) {
    if (z.type === "bear-trap" && (parameters.hidden === "none" || parameters.hidden !== "all" && world.now - z.createdAt > 1500)) continue;
    const old = memory.last?.hazardZones.find((s) => s.id === z.id);
    const coilProperties = z.type === "tesla-coil" ? hazardProperties(z.type) : void 0;
    const coilMaxHealth = coilProperties?.maxHealth;
    const observed2 = {
      id: z.id,
      type: z.type,
      ownerId: z.ownerId,
      x: z.x,
      y: z.y,
      width: z.width,
      height: z.height,
      isNapalm: z.isNapalm === true,
      damage: z.isNapalm ? (players[z.ownerId - 1].character?.attackDamage ?? 16) * 0.1 : 10,
      tickRate: 100,
      lastTick: world.now,
      createdAt: old?.createdAt ?? world.now,
      duration: durations[z.type],
      health: coilMaxHealth === void 0 ? void 0 : Math.round((z.health ?? coilMaxHealth) / (z.maxHealth ?? coilMaxHealth) * 100) / 100 * coilMaxHealth,
      maxHealth: coilMaxHealth,
      attackRange: coilProperties?.attackRange
    };
    const properties = parameters.estimation.properties;
    for (const key of ["damage", "tickRate", "health", "maxHealth", "attackRange"]) {
      const base = observed2[key];
      observed2[key] = properties.mode === "exact" ? z[key] : base === void 0 ? void 0 : estimateNumber(base, properties, random, Math.max(1, base) / 100);
    }
    if (properties.mode === "exact") {
      observed2.lastTick = z.lastTick;
      observed2.lastAttackTarget = z.lastAttackTarget && { ...z.lastAttackTarget };
    }
    if (z.type === "tesla-coil") {
      const movement = parameters.estimation.movement;
      const grounded = world.platforms.some((platform) => Math.abs(z.y + z.height - platform.y) < 2 && z.x + z.width > platform.x && z.x < platform.x + platform.width);
      const dt = memory.last ? (world.now - memory.last.now) / 1e3 : 0;
      const velocity = movement.mode !== "estimated" || grounded ? 0 : old && dt > 0 && dt <= 1.1 ? Math.max(0, (z.y - old.y) / dt) : 0;
      observed2.velocityY = movement.mode === "exact" ? z.velocityY : estimateNumber(velocity, movement, random, 1, true);
      observed2.isGrounded = movement.mode === "exact" ? z.isGrounded : grounded;
      observed2.attackCooldown = properties.mode === "exact" ? z.attackCooldown : estimateNumber(coilProperties.attackCooldown, properties, random);
      if (parameters.estimation.cooldowns.mode === "exact") observed2.lastAttack = z.lastAttack;
      if (parameters.estimation.durations.mode === "exact") observed2.lastSelfDamage = z.lastSelfDamage;
    }
    const duration2 = parameters.estimation.durations;
    observed2.duration = duration2.mode === "exact" ? z.duration : estimateNumber(observed2.duration, duration2, random);
    if (duration2.mode === "exact") observed2.createdAt = z.createdAt;
    if (z.type === "bear-trap" && remembers) {
      const index = traps.findIndex((t) => t.zone.id === z.id);
      const remembered = { zone: observed2, lastSeenAt: observationTime, expiresAt: observationTime + Math.max(0, observed2.duration - (world.now - observed2.createdAt)) };
      if (index < 0) traps.push(remembered);
      else traps[index] = remembered;
    } else hazards.push(observed2);
  }
  hazards.push(...traps.map((t) => ({ ...t.zone, createdAt: world.now - (t.zone.duration - (t.expiresAt - observationTime)) })));
  const hitboxes = !parameters.information.meleeHitboxes || parameters.hiddenAttacks === "none" ? [] : parameters.hiddenAttacks === "exact" ? world.attackHitboxes.map((h) => ({ ...h })) : players.flatMap((p) => {
    const geometry = basicMeleeGeometry(p);
    if (!geometry || !p.character) return [];
    const id = "observed-attack-" + p.id;
    const old = memory.last?.attackHitboxes.find((h) => h.id === id);
    const onset = p.isAttacking && !memory.last?.players[p.id - 1].isAttacking;
    if (!p.isAttacking && (!old || world.now - old.createdAt > Math.max(geometry.duration, old.duration))) return [];
    return [{
      ...geometry,
      id,
      ownerId: p.id,
      x: old && !onset ? old.x : geometry.x,
      y: old && !onset ? old.y : geometry.y,
      sourceX: old && !onset ? old.sourceX : geometry.sourceX,
      createdAt: old && !onset ? old.createdAt : world.now,
      damage: p.character.attackDamage,
      knockback: 50
    }];
  });
  for (const h of hitboxes) {
    const duration2 = parameters.estimation.durations, properties = parameters.estimation.properties;
    h.duration = duration2.mode === "exact" ? h.duration : estimateNumber(h.duration, duration2, random);
    if (parameters.hiddenAttacks === "exact" && duration2.mode !== "exact") h.createdAt = memory.last?.attackHitboxes.find((old) => old.id === h.id)?.createdAt ?? world.now;
    const damage = players[h.ownerId - 1].character?.attackDamage ?? 10;
    h.damage = properties.mode === "exact" ? h.damage : estimateNumber(damage, properties, random, damage / 100);
    h.knockback = properties.mode === "exact" ? h.knockback : estimateNumber(50, properties, random, 0.5);
  }
  const duration = parameters.estimation.durations;
  const time = (estimated, exact) => duration.mode === "exact" ? exact : estimateNumber(estimated, duration, random);
  const observed = {
    players,
    projectiles,
    hazardZones: hazards,
    attackHitboxes: hitboxes,
    platforms: world.platforms,
    mapId: world.mapId,
    now: world.now,
    deltaTime: world.deltaTime,
    isOvertime: world.isOvertime,
    roundTimeRemaining: duration.mode === "exact" ? world.roundTimeRemaining : Math.ceil(world.roundTimeRemaining),
    sandstormActive: parameters.information.wind && world.sandstormActive,
    sandstormDirection: parameters.information.wind && world.sandstormActive ? world.sandstormDirection : "right",
    sandstormTimer: parameters.information.wind && world.sandstormActive ? time(1e3, world.sandstormTimer) : 0,
    lightningStrikes: parameters.information.lightning ? world.lightningStrikes.map((s) => {
      const seen = memory.last?.lightningStrikes.find((v) => v.x === s.x && !v.struck)?.warningStart ?? world.now;
      return { x: s.x, struck: s.struck, warningStart: world.now - time(world.now - seen, world.now - s.warningStart) };
    }) : [],
    soulZones: parameters.information.recoveryZones ? world.soulZones.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
      createdAt: duration.mode === "exact" ? s.createdAt : memory.last?.soulZones.find((v) => v.id === s.id)?.createdAt ?? world.now,
      duration: time(6e3, s.duration)
    })) : [],
    vineShields: parameters.information.vines ? world.vineShields.filter((v) => v.hp > 0 && v.destroyedAt === void 0).map((v) => ({
      id: v.id,
      x: v.x,
      y: v.y,
      width: v.width,
      height: v.height,
      hp: parameters.estimation.properties.mode === "exact" ? v.hp : 1,
      createdAt: duration.mode === "exact" ? v.createdAt : memory.last?.vineShields.find((s) => s.id === v.id)?.createdAt ?? world.now,
      duration: time(12e3, v.duration)
    })) : []
  };
  return { world: observed, memory: { last: { ...observed, players: [inferred[0], inferred[1]] }, traps } };
}

// src/hooks/ai/difficulty.ts
function createDifficultySession(seed = Math.floor(Math.random() * 4294967296)) {
  const rng = seededRandom(seed);
  const automaticTraits = { ...NEUTRAL_AI_TRAITS };
  for (const name of Object.keys(AI_TRAIT_LABELS)) {
    let value;
    do {
      value = 1 + gaussian(rng.next) * 0.15;
    } while (value < 0 || value > 2);
    automaticTraits[name] = value;
  }
  return { automaticTraits, model: createOpponentModel(), randomState: rng.state() };
}
function resolveTraits(settings, session) {
  const result = { ...NEUTRAL_AI_TRAITS };
  for (const name of Object.keys(AI_TRAIT_LABELS)) result[name] = settings.traits[name].automatic ? session.automaticTraits[name] : settings.traits[name].value;
  return result;
}
var createDifficultyRuntime = (session) => ({
  session: { ...session, model: resetObservation(session.model) },
  activeTime: 0,
  lastObservedAt: -Infinity,
  perception: createPerceptionMemory(),
  observations: [],
  inputs: [],
  keys: emptyAIKeys(),
  observationsTaken: 0,
  decisionsMade: 0
});
var inputGroups = [
  ["arrowLeft", "arrowRight"],
  ["arrowUp", "arrowDown"],
  ["shift"],
  ["enter"],
  ["backslash"]
];
var playerOneInputGroups = [
  ["a", "d"],
  ["w", "s"],
  ["f"],
  ["g"],
  ["h"]
];
function flushInputs(inputs, keys, now) {
  const remaining = [];
  for (const input of inputs) {
    if (input.readyAt <= now) Object.assign(keys, input.values);
    else remaining.push(input);
  }
  return remaining;
}
function stepDifficulty(world, settings, previous, observerId = 2, diagnosePosition) {
  const parameters = settings.parameters;
  const activeTime = previous.activeTime + Math.max(0, world.deltaTime);
  const rng = seededRandom(previous.session.randomState);
  const keys = { ...previous.keys };
  let inputs = flushInputs(previous.inputs, keys, activeTime);
  const observations = [...previous.observations];
  let perception = previous.perception;
  let lastObservedAt = previous.lastObservedAt;
  let observationsTaken = previous.observationsTaken;
  if (activeTime - lastObservedAt >= parameters.observationInterval) {
    const sample = perceiveWorld(world, parameters, perception, activeTime, rng.next, observerId);
    perception = sample.memory;
    const delay = parameters.reactionMin + rng.next() * (parameters.reactionMax - parameters.reactionMin);
    const readyAt = Math.max(activeTime + delay, observations[observations.length - 1]?.readyAt ?? 0);
    observations.push({ readyAt, world: sample.world });
    lastObservedAt = activeTime;
    observationsTaken++;
  }
  let latest;
  let model = previous.session.model;
  while (observations.length && observations[0].readyAt <= activeTime) {
    const sample = observations.shift();
    latest = sample.world;
    model = observeOpponent(model, latest.players[observerId === 1 ? 1 : 0], latest.players[observerId - 1], latest.now, parameters.learningOptions);
  }
  let memory = previous.memory;
  let decisionsMade = previous.decisionsMade;
  if (latest) {
    const forecasts = parameters.prediction > 0 ? parameters.forecasts : {
      opponent: { ...parameters.forecasts.opponent, horizonMs: 0 },
      projectiles: { ...parameters.forecasts.projectiles, horizonMs: 0 },
      environment: { ...parameters.forecasts.environment, horizonMs: 0 }
    };
    const decision = decideAI(prepareAIFrame(latest, { forecasts, random: rng.next }), latest.players[observerId - 1], model, memory, { parameters, traits: resolveTraits(settings, previous.session), random: rng.next }, diagnosePosition);
    memory = decision.memory;
    decisionsMade++;
    (observerId === 1 ? playerOneInputGroups : inputGroups).forEach((group, index) => {
      const kind = Object.keys(AI_INPUT_LABELS)[index];
      const input = parameters.inputs[kind];
      const min = input.useCommonPrecision ? parameters.precisionMin : input.precisionMin;
      const max = input.useCommonPrecision ? parameters.precisionMax : input.precisionMax;
      const precision = (min + rng.next() * (max - min)) / 100;
      const pending = inputs.find((i) => i.group === index);
      if (pending && group.every((key) => pending.values[key] === decision.keys[key])) return;
      inputs = inputs.filter((i) => i.group !== index);
      if (group.every((key) => keys[key] === decision.keys[key])) return;
      if (precision < 1 && rng.next() >= precision) return;
      const values = {};
      group.forEach((key) => {
        values[key] = decision.keys[key];
      });
      const delayMaxMs = input.useCommonDelay ? parameters.inputDelayMaxMs : input.delayMaxMs;
      inputs.push({ group: index, readyAt: activeTime + (delayMaxMs > 0 ? rng.next() * delayMaxMs : 0), values });
    });
    inputs = flushInputs(inputs, keys, activeTime);
  }
  return {
    session: { ...previous.session, model, randomState: rng.state() },
    activeTime,
    lastObservedAt,
    perception,
    observations,
    inputs,
    keys,
    memory,
    observationsTaken,
    decisionsMade
  };
}

// src/hooks/useGameEngine.ts
var import_react = require("react");

// src/types/map.ts
var MAPS = {
  default: {
    id: "default",
    name: "Default Arena",
    nameKo: "\uAE30\uBCF8 \uC544\uB808\uB098",
    description: "\uD658\uACBD \uC694\uC18C \uC5C6\uC74C",
    platforms: [
      { id: "ground", x: 0, y: 480, width: 800, height: 20, type: "solid" },
      { id: "platform-left", x: 80, y: 350, width: 180, height: 15, type: "one-way" },
      { id: "platform-right", x: 540, y: 350, width: 180, height: 15, type: "one-way" },
      { id: "platform-center", x: 300, y: 250, width: 200, height: 15, type: "one-way" },
      { id: "platform-small-left", x: 150, y: 180, width: 100, height: 12, type: "one-way" },
      { id: "platform-small-right", x: 550, y: 180, width: 100, height: 12, type: "one-way" }
    ],
    bgGradient: "from-muted/50 to-muted",
    arenaStyle: {},
    environmentEffects: []
  },
  wasteland: {
    id: "wasteland",
    name: "Wasteland",
    nameKo: "\uD669\uC57C",
    description: "\uB79C\uB364 \uC8FC\uAE30\uB9C8\uB2E4 \uBAA8\uB798\uD3ED\uD48D\uC774 \uBAB0\uC544\uCE69\uB2C8\uB2E4",
    platforms: [
      { id: "ground", x: 0, y: 480, width: 800, height: 20, type: "solid" }
    ],
    bgGradient: "from-amber-900/40 to-yellow-800/50",
    arenaStyle: { backgroundColor: "rgba(180, 140, 80, 0.15)" },
    groundStyle: { background: "linear-gradient(to right, #b8860b, #d2a94c, #b8860b)" },
    environmentEffects: [{ type: "sandstorm" }]
  },
  graveyard: {
    id: "graveyard",
    name: "Graveyard",
    nameKo: "\uACF5\uB3D9\uBB18\uC9C0",
    description: "\uBC88\uAC1C\uAC00 \uCE58\uACE0 \uC601\uD63C \uC601\uC5ED\uC774 \uC0DD\uC131\uB429\uB2C8\uB2E4",
    platforms: [
      { id: "ground", x: 0, y: 480, width: 800, height: 20, type: "solid" },
      { id: "platform-left", x: 120, y: 340, width: 200, height: 15, type: "one-way" },
      { id: "platform-right", x: 480, y: 340, width: 200, height: 15, type: "one-way" }
    ],
    bgGradient: "from-slate-900/60 to-indigo-950/50",
    arenaStyle: { backgroundColor: "rgba(30, 20, 50, 0.25)" },
    groundStyle: { background: "linear-gradient(to right, #2d3436, #636e72, #2d3436)" },
    environmentEffects: [{ type: "lightning" }, { type: "soul-zone" }]
  },
  jungle: {
    id: "jungle",
    name: "Jungle",
    nameKo: "\uC815\uAE00",
    description: "\uC78E\uC774 \uB5A8\uC5B4\uC9C0\uACE0 \uB369\uAD74\uC774 \uD22C\uC0AC\uCCB4\uB97C \uCC28\uB2E8\uD569\uB2C8\uB2E4",
    platforms: [
      { id: "ground", x: 0, y: 480, width: 800, height: 20, type: "solid" },
      { id: "platform-left-low", x: 50, y: 380, width: 160, height: 15, type: "one-way" },
      { id: "platform-right-low", x: 590, y: 380, width: 160, height: 15, type: "one-way" },
      { id: "platform-center", x: 280, y: 290, width: 240, height: 15, type: "one-way" },
      { id: "platform-left-high", x: 100, y: 200, width: 140, height: 12, type: "one-way" },
      { id: "platform-right-high", x: 560, y: 200, width: 140, height: 12, type: "one-way" },
      { id: "platform-center-high", x: 310, y: 110, width: 180, height: 12, type: "one-way" }
    ],
    bgGradient: "from-green-900/40 to-emerald-800/40",
    arenaStyle: { backgroundColor: "rgba(20, 80, 40, 0.15)" },
    groundStyle: { background: "linear-gradient(to right, #2d5016, #3a6b23, #2d5016)" },
    environmentEffects: [{ type: "falling-leaves" }, { type: "vine-shield" }]
  },
  volcano: {
    id: "volcano",
    name: "Volcano",
    nameKo: "\uD654\uC0B0",
    description: "\uBC14\uB2E5\uC774 \uC6A9\uC554\uC73C\uB85C \uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4",
    platforms: [
      // NO solid ground - lava is the floor
      { id: "ground", x: 0, y: 480, width: 800, height: 20, type: "solid" },
      { id: "platform-left", x: 80, y: 360, width: 200, height: 15, type: "one-way" },
      { id: "platform-center", x: 300, y: 260, width: 200, height: 15, type: "one-way" },
      { id: "platform-right", x: 520, y: 360, width: 200, height: 15, type: "one-way" }
    ],
    bgGradient: "from-red-950/50 to-orange-900/40",
    arenaStyle: { backgroundColor: "rgba(100, 20, 10, 0.15)" },
    groundStyle: {
      background: "linear-gradient(to right, #ff4500, #ff6347, #ff4500)",
      boxShadow: "0 0 20px rgba(255, 69, 0, 0.6)"
    },
    environmentEffects: [{ type: "lava-floor" }],
    hasLavaFloor: true
  }
};

// src/hooks/ai/diagnostics.ts
var emptyAction = () => ({
  uses: 0,
  mana: 0,
  damage: 0,
  healing: 0,
  blocked: 0,
  emitted: 0,
  hits: 0,
  selfDamage: 0,
  cloneDamage: 0
});
var emptyActions = () => ({
  attack: emptyAction(),
  skill: emptyAction(),
  ultimate: emptyAction(),
  defense: emptyAction()
});
var copyActions = (actions) => ({
  attack: { ...actions.attack },
  skill: { ...actions.skill },
  ultimate: { ...actions.ultimate },
  defense: { ...actions.defense }
});
var createCombatDiagnostics = () => ({
  attempts: [0, 0],
  hits: [0, 0],
  directDamage: [0, 0],
  environmentDamage: [0, 0],
  seenIds: [],
  hitIds: [],
  ticks: 0,
  effectiveDamage: [0, 0],
  receivedDamage: [0, 0],
  healing: [0, 0],
  cloneDamage: [0, 0],
  damageByKind: { direct: [0, 0], zone: [0, 0], burn: [0, 0], poison: [0, 0], environment: [0, 0], self: [0, 0] },
  actions: [emptyActions(), emptyActions()],
  cloneActions: [emptyActions(), emptyActions()],
  entityActions: {},
  entityActionIds: {},
  entityClones: {},
  activeActionIds: {},
  actionHitIds: [],
  blockedIds: [],
  dotSources: {},
  poisonOwners: {},
  meleeGeometry: [
    { emitted: 0, completed: 0, contacts: 0, misses: 0, deflections: 0, deflectionOnly: 0 },
    { emitted: 0, completed: 0, contacts: 0, misses: 0, deflections: 0, deflectionOnly: 0 }
  ],
  pendingMelee: {}
});
function nextCombatDiagnostics(previous, advanceTick = true) {
  return previous && {
    ...previous,
    attempts: [...previous.attempts],
    hits: [...previous.hits],
    directDamage: [...previous.directDamage],
    environmentDamage: [...previous.environmentDamage],
    hitIds: [...previous.hitIds],
    ticks: previous.ticks + (advanceTick ? 1 : 0),
    effectiveDamage: [...previous.effectiveDamage],
    receivedDamage: [...previous.receivedDamage],
    healing: [...previous.healing],
    cloneDamage: [...previous.cloneDamage],
    damageByKind: {
      direct: [...previous.damageByKind.direct],
      zone: [...previous.damageByKind.zone],
      burn: [...previous.damageByKind.burn],
      poison: [...previous.damageByKind.poison],
      environment: [...previous.damageByKind.environment],
      self: [...previous.damageByKind.self]
    },
    actions: [copyActions(previous.actions[0]), copyActions(previous.actions[1])],
    cloneActions: [copyActions(previous.cloneActions[0]), copyActions(previous.cloneActions[1])],
    entityActions: { ...previous.entityActions },
    entityActionIds: { ...previous.entityActionIds },
    entityClones: { ...previous.entityClones },
    activeActionIds: { ...previous.activeActionIds },
    actionHitIds: [...previous.actionHitIds],
    blockedIds: [...previous.blockedIds],
    dotSources: { ...previous.dotSources },
    poisonOwners: { ...previous.poisonOwners },
    meleeGeometry: [{ ...previous.meleeGeometry[0] }, { ...previous.meleeGeometry[1] }],
    pendingMelee: Object.fromEntries(Object.entries(previous.pendingMelee).map(([id, trial]) => [id, { ...trial }]))
  };
}
function recordMeleeCreation(metrics, entity) {
  if (!metrics || metrics.pendingMelee[entity.id]) return;
  metrics.meleeGeometry[entity.ownerId - 1].emitted++;
  metrics.pendingMelee[entity.id] = { ownerId: entity.ownerId, contacted: false, deflected: false };
}
function recordMeleeContact(metrics, id, contacted) {
  const trial = metrics?.pendingMelee[id];
  if (trial && contacted) trial.contacted = true;
}
function recordMeleeDeflection(metrics, id) {
  const trial = metrics?.pendingMelee[id];
  if (trial) trial.deflected = true;
}
function finishMeleeTrials(metrics, activeIds) {
  if (!metrics) return;
  const active = new Set(activeIds);
  for (const [id, trial] of Object.entries(metrics.pendingMelee)) {
    if (active.has(id)) continue;
    const metric = metrics.meleeGeometry[trial.ownerId - 1];
    metric.completed++;
    if (trial.contacted) metric.contacts++;
    else metric.misses++;
    if (trial.deflected) {
      metric.deflections++;
      if (!trial.contacted) metric.deflectionOnly++;
    }
    delete metrics.pendingMelee[id];
  }
}
var diagnosticPlayerKey = (player) => player.isClone ? player.aiControllerId ?? `clone:${player.id}:${player.createdAt}` : `player:${player.id}`;
function recordAction(metrics, ownerId, action, mana = 0, isClone = false) {
  if (!metrics) return;
  const actions = isClone ? metrics.cloneActions : metrics.actions;
  actions[ownerId - 1][action].uses++;
  actions[ownerId - 1][action].mana += mana;
}
function recordEntityAction(metrics, entity, action, actionId, isClone = false) {
  if (!metrics) return;
  metrics.entityActions[entity.id] = action;
  metrics.entityActionIds[entity.id] = actionId;
  metrics.entityClones[entity.id] = isClone;
  (isClone ? metrics.cloneActions : metrics.actions)[entity.ownerId - 1][action].emitted++;
}
function entityDamageSource(metrics, entity, kind) {
  return {
    kind,
    ownerId: entity.ownerId,
    entityId: entity.id,
    action: metrics?.entityActions[entity.id],
    actionId: metrics?.entityActionIds[entity.id],
    isClone: metrics?.entityClones[entity.id]
  };
}
function recordBlocked(metrics, defender, damage, action = "defense", entityId) {
  if (!metrics) return;
  if (entityId) {
    const key = defender.id + ":" + !!defender.isClone + ":" + action + ":" + entityId;
    if (metrics.blockedIds.includes(key)) return;
    metrics.blockedIds.push(key);
  }
  (defender.isClone ? metrics.cloneActions : metrics.actions)[defender.id - 1][action].blocked += damage;
}
function recordHealthChange(metrics, target, before, after, source) {
  if (!metrics || before === after) return;
  const damage = Math.max(0, before - after), healing = Math.max(0, after - before);
  const action = source.action ?? (source.entityId ? metrics.entityActions[source.entityId] : void 0);
  const actionId = source.actionId ?? (source.entityId ? metrics.entityActionIds[source.entityId] : void 0);
  const isClone = source.isClone ?? (source.entityId ? metrics.entityClones[source.entityId] : false);
  if (target.isClone) metrics.cloneDamage[target.id - 1] += damage;
  else {
    metrics.receivedDamage[target.id - 1] += damage;
    metrics.healing[target.id - 1] += healing;
    metrics.damageByKind[source.kind][target.id - 1] += damage;
  }
  if (source.ownerId !== null) {
    if (source.ownerId !== target.id && !target.isClone) metrics.effectiveDamage[source.ownerId - 1] += damage;
    if (action) {
      const metric = (isClone ? metrics.cloneActions : metrics.actions)[source.ownerId - 1][action];
      if (source.ownerId === target.id) metric.selfDamage += damage;
      else if (target.isClone) metric.cloneDamage += damage;
      else metric.damage += damage;
      metric.healing += healing;
      if (damage > 0 && source.ownerId !== target.id && !target.isClone && actionId && !metrics.actionHitIds.includes(actionId)) {
        metric.hits++;
        metrics.actionHitIds.push(actionId);
      }
    }
  }
}
function recordHit(metrics, id, ownerId, damage) {
  if (!metrics || damage <= 0) return;
  metrics.directDamage[ownerId - 1] += damage;
  const key = `${ownerId}:${id}`;
  if (!metrics.hitIds.includes(key)) {
    metrics.hits[ownerId - 1]++;
    metrics.hitIds.push(key);
  }
}

// src/types/engineRuntime.ts
function createEngineEvaluationState(runtime, previous) {
  if (!runtime?.controllers && !runtime?.cloneControllers) return void 0;
  const state = { controllers: {}, cloneModels: {} };
  for (const side of [1, 2]) {
    const controller = runtime.controllers?.[side];
    if (controller && typeof controller !== "function") {
      const prior = previous?.controllers[side];
      state.controllers[side] = prior ? controller.reset(prior) : controller.initial();
    }
    const cloneController = runtime.cloneControllers?.[side];
    if (cloneController) {
      const prior = previous?.cloneModels[side];
      state.cloneModels[side] = prior ? cloneController.reset(prior) : cloneController.initial();
    }
  }
  return state;
}
function createTickRandom(source, scope, now) {
  const counters = { environment: 0, combat: 0, id: 0, cosmetic: 0 };
  return (stream) => source ? source(stream, scope, now, counters[stream]++) : Math.random();
}
function createEngineEntities(context, onCreate) {
  const track = (entity, kind) => {
    onCreate?.(entity, kind);
    return entity;
  };
  return {
    createProjectile: (type, owner, x, y, vx, vy, damage) => track(createProjectile(type, owner, x, y, vx, vy, damage, context), "projectile"),
    createHazardZone: (type, owner, x, y, damage, duration) => track(createHazardZone(type, owner, x, y, damage, duration, context), "hazard"),
    createAttackHitbox: (owner, x, y, width, height, damage, duration, canDeflect = false, sourceX) => track(createAttackHitbox(owner, x, y, width, height, damage, duration, canDeflect, sourceX, context), "melee")
  };
}

// src/hooks/useGameEngine.ts
var TICK_RATE = 1e3 / 60;
var ARCHER_BURST_COUNT = 8;
var ARCHER_BURST_INTERVAL = 80;
var ARCHER_BURST_SPREAD = 10 * Math.PI / 180;
var useGameEngine = (player1Character, player2Character, roundTimeLimit, onRoundEnd, gameMode = "multi", isOvertimeProp = false, roundNumber = 1, mapId = "default", learningSessionRef, collectDiagnostics = false, aiSettings, runtime) => {
  const map = MAPS[mapId];
  const now0 = Date.now();
  const [initialDifficultySession] = (0, import_react.useState)(() => gameMode === "single" && aiSettings ? learningSessionRef?.current.difficulty ?? createDifficultySession() : void 0);
  const createInitialEngineState = (0, import_react.useCallback)((previousEvaluationState) => {
    const random = createTickRandom(runtime?.random, "initial", Date.now());
    const players = [
      createInitialPlayer(1, player1Character),
      createInitialPlayer(2, player2Character)
    ];
    if (mapId === "volcano") {
      const leftPlatform = map.platforms.find((p) => p.id === "platform-left");
      const rightPlatform = map.platforms.find((p) => p.id === "platform-right");
      if (leftPlatform) {
        players[0].x = leftPlatform.x + leftPlatform.width / 2 - PLAYER_SIZE / 2;
        players[0].y = leftPlatform.y - PLAYER_SIZE;
      }
      if (rightPlatform) {
        players[1].x = rightPlatform.x + rightPlatform.width / 2 - PLAYER_SIZE / 2;
        players[1].y = rightPlatform.y - PLAYER_SIZE;
      }
    }
    return {
      ...runtime?.controllers || runtime?.cloneControllers ? { evaluationState: createEngineEvaluationState(runtime, previousEvaluationState) } : {},
      aiState: {
        ...createAIRoundState(learningSessionRef?.current),
        ...initialDifficultySession ? { difficulty: createDifficultyRuntime(initialDifficultySession) } : {}
      },
      diagnostics: collectDiagnostics ? createCombatDiagnostics() : void 0,
      players,
      clones: [],
      projectiles: [],
      explosionEffects: [],
      hazardZones: [],
      attackHitboxes: [],
      roundTimeRemaining: isOvertimeProp ? 30 : roundTimeLimit === 0 ? 999 : roundTimeLimit,
      isRoundActive: true,
      roundWinner: null,
      isPaused: false,
      platforms: map.platforms,
      isOvertime: isOvertimeProp,
      // Map environment state
      sandstormActive: false,
      sandstormDirection: "right",
      sandstormTimer: 0,
      nextSandstormTime: Date.now() + 8e3 + random("environment") * 7e3,
      lightningStrikes: [],
      nextLightningTime: Date.now() + 6e3 + random("environment") * 6e3,
      soulZones: [],
      nextSoulZoneTime: Date.now() + 1e4 + random("environment") * 8e3,
      vineShields: [],
      nextVineTime: Date.now() + 7e3 + random("environment") * 8e3,
      lastLavaDamage: [0, 0],
      fallingLeaves: []
    };
  }, [player1Character, player2Character, roundTimeLimit, isOvertimeProp, mapId, map, learningSessionRef, collectDiagnostics, initialDifficultySession, runtime]);
  const [gameState, setGameState] = (0, import_react.useState)(createInitialEngineState);
  (0, import_react.useEffect)(() => {
    if (learningSessionRef) learningSessionRef.current = gameState.aiState.learning;
  }, [gameState.aiState.learning, learningSessionRef]);
  const gameStateRef = (0, import_react.useRef)(gameState);
  const keysRefHolder = (0, import_react.useRef)(null);
  const lastTickRef = (0, import_react.useRef)(Date.now());
  const roundStartTimeRef = (0, import_react.useRef)(Date.now());
  const pausedAtRef = (0, import_react.useRef)(null);
  const shieldManaTickRef = (0, import_react.useRef)([0, 0]);
  (0, import_react.useEffect)(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  (0, import_react.useEffect)(() => {
    if (gameState.isPaused) {
      pausedAtRef.current ??= Date.now();
    } else if (pausedAtRef.current !== null) {
      roundStartTimeRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
    }
  }, [gameState.isPaused]);
  const roundEndingRef = (0, import_react.useRef)(false);
  const setKeysRef = (0, import_react.useCallback)((ref) => {
    keysRefHolder.current = ref;
  }, []);
  const checkCollision = (x1, y1, w1, h1, x2, y2, w2, h2) => {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
  };
  const applyDamageRaw = (player, damage, isHazard = false) => {
    if (player.isInvulnerable) return { player, dealt: 0 };
    if (player.isEvading && !isHazard) return { player, dealt: 0 };
    let damageMultiplier = 1;
    let isBreakingFreeze = false;
    if (player.isFrozen) {
      damageMultiplier = 1.25;
      isBreakingFreeze = true;
    }
    const actualDamage = damage * damageMultiplier * (1 - player.damageReduction);
    if (player.dodgesRemaining > 0 && !isHazard) {
      return {
        player: {
          ...player,
          dodgesRemaining: player.dodgesRemaining - 1,
          isEvading: true,
          evadeDuration: 500
          // 0.5s
        },
        dealt: 0
      };
    }
    const newHealth = Math.max(0, player.health - actualDamage);
    const updatedPlayer = { ...player, health: newHealth };
    if (isBreakingFreeze && !isHazard) {
      updatedPlayer.isFrozen = false;
      updatedPlayer.frozenDuration = 0;
      updatedPlayer.freezeGauge = 0;
    }
    return {
      player: updatedPlayer,
      dealt: actualDamage
    };
  };
  const updatePlayer = (player, keys, deltaTime, otherPlayer, shieldManaTick, hazardZones, platforms, diagnostics, randomScope) => {
    const now = Date.now();
    const random = createTickRandom(runtime?.random, randomScope ?? player.aiControllerId ?? "player:" + player.id, now);
    let activeAction = "attack";
    const playerKey = diagnosticPlayerKey(player);
    const recordPlayerAction = (action, mana = 0) => {
      recordAction(diagnostics, player.id, action, mana, player.isClone);
      if (diagnostics) diagnostics.activeActionIds[playerKey + ":" + action] = playerKey + ":" + now + ":" + action;
    };
    const { createProjectile: createProjectile2, createHazardZone: createHazardZone2, createAttackHitbox: createAttackHitbox2 } = createEngineEntities(
      runtime?.random ? { now, random: () => random("id") } : void 0,
      diagnostics ? (entity, kind) => {
        recordEntityAction(
          diagnostics,
          entity,
          activeAction,
          diagnostics.activeActionIds[playerKey + ":" + activeAction] ?? playerKey + ":" + now + ":" + activeAction,
          player.isClone
        );
        if (kind === "melee" && activeAction === "attack" && !player.isClone) recordMeleeCreation(diagnostics, entity);
      } : void 0
    );
    const applyDamage = (target, damage, isHazard = false, source = { kind: "self", ownerId: player.id, action: "skill" }) => {
      const result = applyDamageRaw(target, damage, isHazard);
      recordHealthChange(diagnostics, target, target.health, result.player.health, source);
      return result;
    };
    const setHealth = (target, health, source) => {
      recordHealthChange(diagnostics, target, target.health, health, source);
      target.health = health;
    };
    const isP1 = player.id === 1;
    const character = player.character;
    const manaMultiplier = gameState.isOvertime ? 2 : 1;
    const newProjectiles = [];
    const newHitboxes = [];
    const newHazards = [];
    const newClones = [];
    let newShieldTick = shieldManaTick;
    const jumpKey = isP1 ? keys.w : keys.arrowUp;
    const moveDown = isP1 ? keys.s : keys.arrowDown;
    const moveLeft = isP1 ? keys.a : keys.arrowLeft;
    const moveRight = isP1 ? keys.d : keys.arrowRight;
    const attackKey = isP1 ? keys.f : keys.shift;
    const skillKey = isP1 ? keys.g : keys.enter;
    const ultimateKey = isP1 ? keys.h : keys.backslash;
    let updatedPlayer = { ...player };
    let effectiveMoveLeft = moveLeft;
    let effectiveMoveRight = moveRight;
    let effectiveJump = jumpKey;
    let effectiveMoveDown = moveDown;
    if (updatedPlayer.isHacked) {
      effectiveMoveLeft = moveRight;
      effectiveMoveRight = moveLeft;
      effectiveJump = moveDown;
      effectiveMoveDown = jumpKey;
    }
    if (updatedPlayer.poisonDuration > 0) {
      updatedPlayer.poisonDuration -= deltaTime;
      if (updatedPlayer.poisonDuration <= 0) {
        updatedPlayer.isPoisoned = false;
        updatedPlayer.poisonDuration = 0;
      }
    }
    stepPlayerSlowAndRoot(updatedPlayer, deltaTime);
    if (updatedPlayer.regenDuration > 0) {
      updatedPlayer.regenDuration -= deltaTime;
      const regenAmount = updatedPlayer.healthRegen * (deltaTime / 1e3);
      setHealth(updatedPlayer, Math.min(updatedPlayer.maxHealth, updatedPlayer.health + regenAmount), { kind: "direct", ownerId: player.id, action: "ultimate" });
      if (updatedPlayer.regenDuration <= 0) {
        updatedPlayer.regenDuration = 0;
        updatedPlayer.healthRegen = 0;
      }
    }
    stepPlayerCrowdControl(updatedPlayer, otherPlayer, hazardZones, now, deltaTime);
    stepPlayerMobilityBuffs(updatedPlayer, deltaTime);
    if (updatedPlayer.markDuration && updatedPlayer.markDuration > 0) {
      updatedPlayer.markDuration -= deltaTime;
      if (updatedPlayer.markDuration <= 0) {
        updatedPlayer.isMarked = false;
        updatedPlayer.markDuration = 0;
        updatedPlayer.markOwnerId = void 0;
      }
    }
    if (updatedPlayer.hunterFocusedDuration && updatedPlayer.hunterFocusedDuration > 0) {
      updatedPlayer.hunterFocusedDuration -= deltaTime;
      if (updatedPlayer.hunterFocusedDuration <= 0) {
        updatedPlayer.hunterFocusedDuration = 0;
      }
    }
    if (updatedPlayer.evadeDuration > 0) {
      updatedPlayer.evadeDuration -= deltaTime;
      if (updatedPlayer.evadeDuration <= 0) {
        updatedPlayer.isEvading = false;
        updatedPlayer.evadeDuration = 0;
      }
    }
    if (updatedPlayer.mageUltimateDuration > 0) {
      updatedPlayer.mageUltimateDuration -= deltaTime;
      if (updatedPlayer.mageUltimateDuration <= 0) {
        updatedPlayer.mageUltimateDuration = 0;
        updatedPlayer.damageBoost = 0;
      }
    }
    if (updatedPlayer.silenceDuration > 0) {
      updatedPlayer.silenceDuration -= deltaTime;
      if (updatedPlayer.silenceDuration <= 0) {
        updatedPlayer.isSilenced = false;
        updatedPlayer.silenceDuration = 0;
      }
    }
    if (updatedPlayer.hackedDuration > 0) {
      updatedPlayer.hackedDuration -= deltaTime;
      if (updatedPlayer.hackedDuration <= 0) {
        updatedPlayer.isHacked = false;
        updatedPlayer.hackedDuration = 0;
      }
    }
    const updatePacketBlockStatus = () => {
      const inPacketBlock = hazardZones.some(
        (z) => z.type === "packet-block-zone" && z.ownerId !== updatedPlayer.id && checkCollision(updatedPlayer.x, updatedPlayer.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
      );
      if (inPacketBlock) {
        updatedPlayer.isSilenced = true;
        updatedPlayer.silenceDuration = 100;
      } else if (updatedPlayer.silenceDuration <= 0) {
        updatedPlayer.isSilenced = false;
      }
      if (character.id === "scientist" && updatedPlayer.isSilenced) {
        updatedPlayer.isChargingSkill = false;
        updatedPlayer.skillChargeStartTime = void 0;
      }
    };
    updatePacketBlockStatus();
    updatedPlayer.napalmDuration = Math.max(0, (updatedPlayer.napalmDuration ?? 0) - deltaTime);
    if (updatedPlayer.isBurning && updatedPlayer.burnDuration > 0) {
      const origin = diagnostics?.dotSources["burn:" + playerKey];
      const burnSource = origin && origin.ownerId === updatedPlayer.burnOwner ? origin : { kind: "burn", ownerId: updatedPlayer.burnOwner, action: updatedPlayer.burnIsNapalm ? "ultimate" : void 0 };
      updatedPlayer.burnDuration -= deltaTime;
      if (updatedPlayer.burnIsNapalm) {
        const through = now + Math.min(0, updatedPlayer.burnDuration);
        while (through - updatedPlayer.lastBurnTick >= 250) {
          setHealth(updatedPlayer, Math.max(0, updatedPlayer.health - updatedPlayer.burnDamagePerTick), burnSource);
          updatedPlayer.lastBurnTick += 250;
        }
      } else if (now - updatedPlayer.lastBurnTick >= 250) {
        setHealth(updatedPlayer, Math.max(0, updatedPlayer.health - updatedPlayer.burnDamagePerTick), burnSource);
        updatedPlayer.lastBurnTick = now;
      }
      if (updatedPlayer.burnDuration <= 0) {
        updatedPlayer.isBurning = false;
        updatedPlayer.burnDuration = 0;
        updatedPlayer.burnDamagePerTick = 0;
        updatedPlayer.burnIsNapalm = false;
        updatedPlayer.burnOwner = null;
      }
    }
    if (updatedPlayer.isPoisoned) {
      const poisonDamage = updatedPlayer.maxHealth * 0.0125 * (deltaTime / 1e3);
      setHealth(updatedPlayer, Math.max(0, updatedPlayer.health - poisonDamage), diagnostics?.dotSources["poison:" + playerKey] ?? { kind: "poison", ownerId: diagnostics?.poisonOwners[playerKey] ?? null, action: "skill" });
    }
    const isCharging = character.id === "scientist" && updatedPlayer.isChargingSkill;
    const isShielding = character.id === "gladiator" && updatedPlayer.isShielding;
    const manaRegen = isCharging || isShielding ? 0 : character.manaRegen / 100 * (deltaTime / 1e3) * updatedPlayer.maxMana * manaMultiplier * (updatedPlayer.mageUltimateDuration > 0 ? 1.67 : 1);
    updatedPlayer.mana = Math.min(updatedPlayer.maxMana, updatedPlayer.mana + manaRegen);
    if (updatedPlayer.skillCooldownRemaining > 0) {
      updatedPlayer.skillCooldownRemaining = Math.max(0, updatedPlayer.skillCooldownRemaining - deltaTime);
    }
    if (updatedPlayer.attackCooldownRemaining > 0) {
      updatedPlayer.attackCooldownRemaining = Math.max(0, updatedPlayer.attackCooldownRemaining - deltaTime);
    }
    stepPlayerForces(updatedPlayer, deltaTime);
    if (updatedPlayer.isStunned || updatedPlayer.isFrozen) {
      updatedPlayer.archerBurstRemaining = 0;
      updatedPlayer.archerBurstCooldown = 0;
      stepPlayerMovement(updatedPlayer, { left: effectiveMoveLeft, right: effectiveMoveRight, jump: effectiveJump, down: effectiveMoveDown }, platforms, false, now, deltaTime);
      updatePacketBlockStatus();
      return { player: updatedPlayer, newProjectiles, newHitboxes, newHazards, newClones, newShieldTick };
    }
    if (character.id === "gladiator" && skillKey) {
      if (updatedPlayer.mana >= 2) {
        if (!updatedPlayer.isShielding) recordPlayerAction("defense");
        updatedPlayer.isShielding = true;
        newShieldTick += deltaTime;
        if (newShieldTick >= 100) {
          if (diagnostics) diagnostics.actions[player.id - 1].defense.mana += Math.min(2, updatedPlayer.mana);
          updatedPlayer.mana = Math.max(0, updatedPlayer.mana - 2);
          newShieldTick = 0;
        }
      } else {
        updatedPlayer.isShielding = false;
      }
    } else if (character.id === "gladiator") {
      updatedPlayer.isShielding = false;
    }
    const inBlizzard = hazardZones.some(
      (z) => z.type === "blizzard" && z.ownerId !== updatedPlayer.id && checkCollision(updatedPlayer.x, updatedPlayer.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
    );
    stepPlayerMovement(updatedPlayer, { left: effectiveMoveLeft, right: effectiveMoveRight, jump: effectiveJump, down: effectiveMoveDown }, platforms, inBlizzard, now, deltaTime);
    updatePacketBlockStatus();
    if (character.id === "archer" && updatedPlayer.isSilenced) {
      updatedPlayer.archerBurstRemaining = 0;
      updatedPlayer.archerBurstCooldown = 0;
    }
    if ((updatedPlayer.archerBurstRemaining ?? 0) > 0) {
      updatedPlayer.archerBurstCooldown = (updatedPlayer.archerBurstCooldown ?? 0) - deltaTime;
    }
    if (character.id === "rocketeer" && ultimateKey && updatedPlayer.mana >= 100 && !updatedPlayer.isSilenced && updatedPlayer.napalmDuration <= 0) {
      recordPlayerAction("ultimate", 100);
      updatedPlayer.mana -= 100;
      updatedPlayer.napalmDuration = NAPALM_DURATION_MS;
    }
    const launchRocket = (type, speed, damage) => {
      const rocket = createProjectile2(
        type,
        player.id,
        updatedPlayer.x + PLAYER_SIZE / 2,
        updatedPlayer.y + PLAYER_SIZE / 2,
        (updatedPlayer.facingRight ? 1 : -1) * speed,
        0,
        damage
      );
      if (updatedPlayer.napalmDuration > 0) {
        rocket.isNapalm = true;
        rocket.createsFirePool = true;
        rocket.firePoolDuration = NAPALM_POOL_DURATION_MS;
        rocket.firePoolDamage = damage * 0.075;
        rocket.burnDamage = damage * 0.075;
      }
      newProjectiles.push(rocket);
    };
    const startingArcherBurst = character.id === "archer" && ultimateKey && updatedPlayer.mana >= 100 && !updatedPlayer.isSilenced;
    if (attackKey && updatedPlayer.attackCooldownRemaining <= 0 && !(updatedPlayer.archerBurstRemaining > 0) && !startingArcherBurst) {
      recordPlayerAction("attack");
      updatedPlayer.attackCooldownRemaining = character.attackCooldown;
      updatedPlayer.isAttacking = true;
      const damageMultiplier = gameState.isOvertime ? 2 : 1;
      let damageBoost = updatedPlayer.damageBoost;
      if (updatedPlayer.isHacked) {
        damageBoost -= 0.2;
      }
      const inOwnPacketBlock = hazardZones.some(
        (z) => z.type === "packet-block-zone" && z.ownerId === updatedPlayer.id && checkCollision(updatedPlayer.x, updatedPlayer.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
      );
      if (character.id === "hacker" && inOwnPacketBlock) {
        damageBoost += 0.25;
      }
      const baseDamage = character.attackDamage * (1 + damageBoost) * damageMultiplier;
      const melee = basicMeleeGeometry(updatedPlayer);
      if (melee) newHitboxes.push(createAttackHitbox2(
        player.id,
        melee.x,
        melee.y,
        melee.width,
        melee.height,
        baseDamage,
        melee.duration,
        melee.canDeflectProjectiles,
        melee.sourceX
      ));
      else {
        for (const launch of basicProjectileLaunches(updatedPlayer, baseDamage)) {
          if (launch.type === "rocket" || launch.type === "homing-rocket") {
            launchRocket(launch.type, Math.abs(launch.velocityX), launch.damage);
          } else {
            const projectile = createProjectile2(
              launch.type,
              player.id,
              updatedPlayer.x + PLAYER_SIZE / 2,
              updatedPlayer.y + PLAYER_SIZE / 2,
              launch.velocityX,
              launch.velocityY,
              launch.damage
            );
            if (character.id === "hacker") projectile.isSwapMissile = inOwnPacketBlock;
            newProjectiles.push(projectile);
          }
        }
        if (character.id === "archer" && updatedPlayer.poisonArrowsRemaining > 0) updatedPlayer.poisonArrowsRemaining--;
      }
      setTimeout(() => {
        setGameState((prev) => ({
          ...prev,
          players: prev.players.map(
            (p) => p.id === player.id ? { ...p, isAttacking: false } : p
          )
        }));
      }, 200);
    }
    activeAction = "skill";
    if (skillKey && !character.id.match(/^(gladiator|scientist)$/) && updatedPlayer.skillCooldownRemaining <= 0 && !updatedPlayer.isSilenced) {
      const manaCost = character.skill.manaCost;
      if (updatedPlayer.mana >= manaCost) {
        recordPlayerAction("skill", manaCost);
        updatedPlayer.mana -= manaCost;
        updatedPlayer.skillCooldownRemaining = character.skill.cooldown;
        updatedPlayer.isUsingSkill = true;
        const attackDirection = updatedPlayer.facingRight ? 1 : -1;
        const damageMultiplier = gameState.isOvertime ? 2 : 1;
        const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;
        switch (character.id) {
          case "rocketeer":
            launchRocket(
              "homing-rocket",
              HOMING_ROCKET_SPEED,
              character.attackDamage * (1 + updatedPlayer.damageBoost - (updatedPlayer.isHacked ? 0.2 : 0)) * damageMultiplier
            );
            break;
          case "archer":
            updatedPlayer.poisonArrowsRemaining = 3;
            break;
          case "mage": {
            const largeFireball = createProjectile2(
              "large-fireball",
              player.id,
              otherPlayer.x + PLAYER_SIZE / 2,
              0,
              0,
              750,
              baseDamage * 1.75
            );
            newProjectiles.push(largeFireball);
            break;
          }
          case "ninja": {
            updatedPlayer.isDashing = true;
            const dashDistance = NINJA_DASH_DISTANCE;
            const dashX = updatedPlayer.x + attackDirection * dashDistance;
            updatedPlayer.x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - PLAYER_SIZE, dashX));
            setTimeout(() => {
              setGameState((prev) => ({
                ...prev,
                players: prev.players.map(
                  (p) => p.id === player.id ? { ...p, isDashing: false } : p
                )
              }));
            }, 200);
            break;
          }
          case "hunter": {
            const net = hunterNetLaunch(updatedPlayer, baseDamage);
            newProjectiles.push(createProjectile2(net.type, player.id, net.x, net.y, net.velocityX, net.velocityY, net.damage));
            break;
          }
          case "reaper": {
            const batSpawnX = updatedPlayer.x + PLAYER_SIZE / 2 + attackDirection * (PLAYER_SIZE / 2 + 20);
            const bat = createProjectile2(
              "bat",
              player.id,
              batSpawnX,
              updatedPlayer.y + PLAYER_SIZE / 2,
              // Center vertically
              attackDirection * 550,
              0,
              baseDamage * 0.75
            );
            bat.x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - bat.width, bat.x));
            bat.y = Math.max(ARENA.padding, Math.min(ARENA.height - ARENA.padding - bat.height, bat.y));
            if (process.env.NODE_ENV !== "production") {
              console.log("BAT SPAWN", { id: bat.id, owner: bat.ownerId, x: bat.x, y: bat.y, vx: bat.velocityX, vy: bat.velocityY });
            }
            newProjectiles.push(bat);
            break;
          }
          case "ice-mage":
            for (let i = 0; i < 4; i++) {
              setTimeout(() => {
                setGameState((prev) => {
                  const delayedNow = Date.now();
                  const delayedRandom = createTickRandom(runtime?.random, `avalanche:${player.id}:${now}:${i}`, delayedNow);
                  const { createProjectile: createProjectile3 } = createEngineEntities(
                    runtime?.random ? { now: delayedNow, random: () => delayedRandom("id") } : void 0
                  );
                  const projGap = 33;
                  const currentPlayer = prev.players[player.id - 1];
                  if (!currentPlayer) return prev;
                  const newProj = createProjectile3(
                    "large-snowball",
                    player.id,
                    currentPlayer.x + PLAYER_SIZE / 2,
                    currentPlayer.y + PLAYER_SIZE / 2 + (i - 1) * projGap - projGap * 0.5,
                    // Offset each snowball vertically
                    (currentPlayer.facingRight ? 1 : -1) * 920,
                    0,
                    baseDamage * 0.15
                    // can does multy-hit. so damage is low.
                  );
                  const delayedDiagnostics = nextCombatDiagnostics(prev.diagnostics, false);
                  recordEntityAction(delayedDiagnostics, newProj, "skill", playerKey + ":" + now + ":skill", player.isClone);
                  return {
                    ...prev,
                    diagnostics: delayedDiagnostics,
                    projectiles: [...prev.projectiles, newProj]
                  };
                });
              }, 0);
            }
            break;
          case "hacker": {
            const zone = createHazardZone2(
              "packet-block-zone",
              player.id,
              updatedPlayer.x + attackDirection * 150,
              updatedPlayer.y - 50,
              // Slightly higher
              0,
              // No direct damage
              5e3
            );
            zone.x = updatedPlayer.x + PLAYER_SIZE / 2 + attackDirection * 150 - zone.width / 2;
            zone.y = ARENA.height - ARENA.padding - zone.height;
            zone.y = updatedPlayer.y + PLAYER_SIZE / 2 - zone.height / 2;
            newHazards.push(zone);
            break;
          }
        }
        setTimeout(() => {
          setGameState((prev) => ({
            ...prev,
            players: prev.players.map(
              (p) => p.id === player.id ? { ...p, isUsingSkill: false } : p
            )
          }));
        }, 300);
      }
    }
    if (character.id === "scientist") {
      const manaCost = character.skill.manaCost;
      if (skillKey && !updatedPlayer.isSilenced && !updatedPlayer.isChargingSkill && updatedPlayer.skillCooldownRemaining <= 0 && updatedPlayer.mana >= manaCost) {
        updatedPlayer.isChargingSkill = true;
        updatedPlayer.skillChargeStartTime = now;
      }
      if (updatedPlayer.isChargingSkill) {
        if (updatedPlayer.mana < manaCost) {
          updatedPlayer.isChargingSkill = false;
          updatedPlayer.skillChargeStartTime = void 0;
        } else {
          const chargeDuration = now - (updatedPlayer.skillChargeStartTime || now);
          const fullChargeTime = 1500;
          const overchargeTime = fullChargeTime + 2e3;
          if (chargeDuration > overchargeTime) {
            updatedPlayer.isChargingSkill = false;
            updatedPlayer.skillChargeStartTime = void 0;
            updatedPlayer.skillCooldownRemaining = character.skill.cooldown;
            const damageMultiplier = gameState.isOvertime ? 2 : 1;
            const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;
            const selfDamage = baseDamage * 3.5;
            const selfDamageResult = applyDamage(updatedPlayer, selfDamage);
            updatedPlayer = selfDamageResult.player;
            if (updatedPlayer.health > 0) {
              updatedPlayer.isStunned = true;
              updatedPlayer.stunDuration = 1750;
              updatedPlayer.isSlowed = true;
              updatedPlayer.slowAmount = 0.4;
              updatedPlayer.slowDuration = 6e3;
              const facingDir = updatedPlayer.facingRight ? 1 : -1;
              updatedPlayer.knockbackVelocityX = -facingDir * 300;
              updatedPlayer.knockbackVelocityY = -200;
              updatedPlayer.isGrounded = false;
            }
            const explosionDamage = baseDamage * 2.5;
            const explosion = createHazardZone2(
              "electric-explosion",
              player.id,
              updatedPlayer.x,
              updatedPlayer.y,
              explosionDamage,
              200
              // Instant duration
            );
            explosion.width = 250;
            explosion.height = 250;
            explosion.x = updatedPlayer.x + PLAYER_SIZE / 2 - explosion.width / 2;
            explosion.y = updatedPlayer.y + PLAYER_SIZE / 2 - explosion.height / 2;
            newHazards.push(explosion);
            if (checkCollision(explosion.x, explosion.y, explosion.width, explosion.height, otherPlayer.x, otherPlayer.y, PLAYER_SIZE, PLAYER_SIZE)) {
              const explosionProj = createProjectile2(
                "electric-orb",
                player.id,
                updatedPlayer.x + PLAYER_SIZE / 2,
                updatedPlayer.y + PLAYER_SIZE / 2,
                0,
                0,
                explosionDamage
              );
              explosionProj.width = 1;
              explosionProj.height = 1;
              explosionProj.isExplosive = true;
              explosionProj.explosionRadius = 125;
              explosionProj.lifetime = 50;
              explosionProj.knockback = 220;
              explosionProj.slowAmount = 0.4;
              explosionProj.slowDuration = 5e3;
              newProjectiles.push(explosionProj);
            }
          }
        }
      }
      if (!skillKey && updatedPlayer.isChargingSkill) {
        const chargeStartTime = updatedPlayer.skillChargeStartTime || now;
        const chargeDuration = now - chargeStartTime;
        updatedPlayer.isChargingSkill = false;
        updatedPlayer.skillChargeStartTime = void 0;
        recordPlayerAction("skill", manaCost);
        updatedPlayer.mana -= manaCost;
        updatedPlayer.skillCooldownRemaining = character.skill.cooldown;
        const damageMultiplier = gameState.isOvertime ? 2 : 1;
        const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;
        const shot = scientistOrbLaunch(updatedPlayer, chargeDuration, baseDamage);
        const projectile = createProjectile2(
          shot.type,
          player.id,
          shot.x,
          shot.y,
          shot.velocityX,
          shot.velocityY,
          shot.damage
        );
        projectile.knockback = shot.knockback;
        projectile.slowAmount = shot.slowAmount;
        projectile.slowDuration = shot.slowDuration;
        projectile.stunDuration = shot.stunDuration;
        projectile.chargeLevel = shot.chargeLevel;
        projectile.width = shot.width;
        projectile.height = shot.height;
        projectile.x = updatedPlayer.x + PLAYER_SIZE / 2 - projectile.width / 2;
        projectile.y = updatedPlayer.y + PLAYER_SIZE / 2 - projectile.height / 2;
        newProjectiles.push(projectile);
      }
    }
    activeAction = "ultimate";
    if (character.id !== "rocketeer" && ultimateKey && updatedPlayer.mana >= 100 && !updatedPlayer.isSilenced && !(updatedPlayer.archerBurstRemaining > 0)) {
      recordPlayerAction("ultimate", updatedPlayer.mana);
      updatedPlayer.mana = 0;
      updatedPlayer.isUsingUltimate = true;
      const attackDirection = updatedPlayer.facingRight ? 1 : -1;
      const damageMultiplier = gameState.isOvertime ? 2 : 1;
      const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;
      switch (character.id) {
        case "gladiator":
          updatedPlayer.damageBoost = 0.33;
          updatedPlayer.speedBoost = 0.25;
          updatedPlayer.damageReduction = 0.2;
          updatedPlayer.buffDuration = 5e3;
          updatedPlayer.regenDuration = 5e3;
          updatedPlayer.healthRegen = updatedPlayer.maxHealth * 0.03;
          break;
        case "archer":
          updatedPlayer.archerBurstRemaining = ARCHER_BURST_COUNT;
          updatedPlayer.archerBurstCooldown = 0;
          break;
        case "mage":
          updatedPlayer.mageUltimateDuration = 5e3;
          updatedPlayer.damageBoost = 0.3;
          newHazards.push(createHazardZone2(
            "fire-ring",
            player.id,
            updatedPlayer.x + PLAYER_SIZE / 2 - 90,
            // Center on player
            updatedPlayer.y + PLAYER_SIZE / 2 - 90,
            character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier * 0.05,
            // 5% of buffed attack damage per tick (50% per a second)
            5e3
            // 5 seconds duration
          ));
          break;
        case "ninja":
          updatedPlayer.isInvisible = true;
          updatedPlayer.invisibleDuration = 5e3;
          updatedPlayer.damageBoost = 0.3;
          updatedPlayer.speedBoost = 0.5;
          updatedPlayer.dodgesRemaining = 2;
          break;
        case "scientist":
          newHazards.push(createHazardZone2(
            "tesla-coil",
            player.id,
            updatedPlayer.x,
            updatedPlayer.y,
            baseDamage * 0.1,
            3e4
          ));
          break;
        case "hunter":
          updatedPlayer.hunterFocusedDuration = 5e3;
          updatedPlayer.damageBoost = 0;
          break;
        case "reaper":
          updatedPlayer.isInvulnerable = true;
          updatedPlayer.isFlying = true;
          updatedPlayer.invulnerableDuration = 2500;
          updatedPlayer.speedBoost = 0.7;
          updatedPlayer.trailPositions = [];
          break;
        case "ice-mage": {
          const blizzardStone = createProjectile2(
            "blizzard-stone",
            player.id,
            updatedPlayer.x,
            updatedPlayer.y,
            attackDirection * 600,
            // Throw forward
            -100,
            // High arc
            baseDamage * 0.02
          );
          newProjectiles.push(blizzardStone);
          break;
        }
        case "hacker": {
          const hackProj = createProjectile2(
            "hacking",
            player.id,
            otherPlayer.x + PLAYER_SIZE / 2,
            // Instant hit location
            otherPlayer.y + PLAYER_SIZE / 2,
            0,
            0,
            0
          );
          hackProj.width = 1;
          hackProj.height = 1;
          hackProj.lifetime = 50;
          hackProj.isHackUltimate = true;
          newProjectiles.push(hackProj);
          break;
        }
      }
      setTimeout(() => {
        setGameState((prev) => ({
          ...prev,
          players: prev.players.map(
            (p) => p.id === player.id ? { ...p, isUsingUltimate: false } : p
          )
        }));
      }, 500);
    }
    if (character.id === "archer") {
      while ((updatedPlayer.archerBurstRemaining ?? 0) > 0 && (updatedPlayer.archerBurstCooldown ?? 0) <= 0) {
        const direction = updatedPlayer.facingRight ? 1 : -1;
        const angle = Math.atan2(-80, 1e3) + (random("combat") - 0.5) * ARCHER_BURST_SPREAD;
        const speed = Math.hypot(1e3, 80);
        const damageMultiplier = gameState.isOvertime ? 2 : 1;
        const damageBoost = updatedPlayer.damageBoost - (updatedPlayer.isHacked ? 0.2 : 0);
        newProjectiles.push(createProjectile2(
          "arrow",
          player.id,
          updatedPlayer.x + PLAYER_SIZE / 2,
          updatedPlayer.y + PLAYER_SIZE / 2,
          direction * Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          character.attackDamage * (1 + damageBoost) * damageMultiplier
        ));
        updatedPlayer.archerBurstRemaining = (updatedPlayer.archerBurstRemaining ?? 0) - 1;
        updatedPlayer.archerBurstCooldown = (updatedPlayer.archerBurstCooldown ?? 0) + ARCHER_BURST_INTERVAL;
      }
      if (!updatedPlayer.archerBurstRemaining) updatedPlayer.archerBurstCooldown = 0;
    }
    return { player: updatedPlayer, newProjectiles, newHitboxes, newHazards, newClones, newShieldTick };
  };
  const gameLoop = () => {
    const now = Date.now();
    const deltaTime = now - lastTickRef.current;
    lastTickRef.current = now;
    if (!keysRefHolder.current) {
      return;
    }
    const keys = keysRefHolder.current.current;
    setGameState((prev) => {
      if (!prev.isRoundActive || prev.isPaused) return prev;
      const diagnostics = nextCombatDiagnostics(prev.diagnostics);
      const random = createTickRandom(runtime?.random, "engine", now);
      let diagnosticParent;
      const { createProjectile: createProjectile2, createHazardZone: createHazardZone2 } = createEngineEntities(
        runtime?.random ? { now, random: () => random("id") } : void 0,
        diagnostics ? (entity) => {
          if (diagnosticParent?.action) recordEntityAction(
            diagnostics,
            entity,
            diagnosticParent.action,
            diagnosticParent.actionId ?? entity.id,
            diagnosticParent.isClone
          );
        } : void 0
      );
      const controllerWorld = {
        players: prev.players,
        projectiles: prev.projectiles,
        hazardZones: prev.hazardZones,
        attackHitboxes: prev.attackHitboxes,
        platforms: prev.platforms,
        mapId,
        now,
        deltaTime,
        isOvertime: prev.isOvertime,
        roundTimeRemaining: prev.roundTimeRemaining,
        sandstormActive: prev.sandstormActive,
        sandstormDirection: prev.sandstormDirection,
        sandstormTimer: prev.sandstormTimer,
        lightningStrikes: prev.lightningStrikes,
        soulZones: prev.soulZones,
        vineShields: prev.vineShields
      };
      const evaluationState = prev.evaluationState ? {
        controllers: { ...prev.evaluationState.controllers },
        cloneModels: { ...prev.evaluationState.cloneModels }
      } : void 0;
      const evaluateController = (side) => {
        const controller = runtime?.controllers?.[side];
        if (!controller) return void 0;
        if (typeof controller === "function") return controller(controllerWorld);
        const previous = prev.evaluationState?.controllers[side];
        if (!previous || !evaluationState) throw new Error("Evaluation controller state is missing");
        const result = controller.step(controllerWorld, previous);
        evaluationState.controllers[side] = result.state;
        return result.keys;
      };
      const overrideP1 = evaluateController(1);
      const overrideP2 = evaluateController(2);
      for (const side of [1, 2]) {
        const controller = runtime?.cloneControllers?.[side];
        if (!controller || !prev.clones.some((clone) => clone.id === side && clone.health > 0 && now - clone.createdAt <= 6e3)) continue;
        const previous = prev.evaluationState?.cloneModels[side];
        if (!previous || !evaluationState) throw new Error("Evaluation clone learning state is missing");
        evaluationState.cloneModels[side] = controller.observe(controllerWorld, previous);
      }
      const applyDamage = (target, damage, isHazard = false, source) => {
        const result = applyDamageRaw(target, damage, isHazard);
        recordHealthChange(
          diagnostics,
          target,
          target.health,
          result.player.health,
          source ?? { kind: isHazard ? "zone" : "direct", ownerId: target.id === 1 ? 2 : 1 }
        );
        return result;
      };
      const setHealth = (target, health, source) => {
        recordHealthChange(diagnostics, target, target.health, health, source);
        target.health = health;
      };
      const elapsedSeconds = (now - roundStartTimeRef.current) / 1e3;
      let newTimeRemaining;
      if (roundTimeLimit === 0) {
        newTimeRemaining = 999;
      } else {
        newTimeRemaining = Math.max(0, roundTimeLimit - elapsedSeconds);
      }
      const p1Keys = overrideP1 ?? keysRefHolder.current?.current ?? {
        a: false,
        d: false,
        w: false,
        s: false,
        space: false,
        f: false,
        g: false,
        h: false,
        arrowLeft: false,
        arrowRight: false,
        arrowUp: false,
        arrowDown: false,
        enter: false,
        shift: false,
        backslash: false
      };
      const needsUnrestrictedAI = !overrideP2 && gameMode === "single" && !aiSettings || prev.clones.some((clone) => !runtime?.cloneControllers?.[clone.id]);
      const aiFrame = needsUnrestrictedAI ? prepareAIFrame({ ...prev, mapId, now, deltaTime }) : null;
      const learning = needsUnrestrictedAI ? { ...prev.aiState.learning, opponents: {
        1: observeOpponent(prev.aiState.learning.opponents[1], prev.players[0], prev.players[1], now),
        2: observeOpponent(prev.aiState.learning.opponents[2], prev.players[1], prev.players[0], now)
      } } : { ...prev.aiState.learning };
      const controllers = {};
      const difficulty = !overrideP2 && gameMode === "single" && aiSettings && prev.aiState.difficulty ? stepDifficulty({ ...prev, mapId, now, deltaTime }, aiSettings, prev.aiState.difficulty) : void 0;
      if (difficulty) learning.difficulty = difficulty.session;
      const p2Decision = difficulty ? { keys: difficulty.keys, memory: difficulty.memory } : !overrideP2 && gameMode === "single" && aiFrame ? decideAI(aiFrame, prev.players[1], learning.opponents[1], prev.aiState.controllers.player2) : null;
      if (p2Decision?.memory) controllers.player2 = p2Decision.memory;
      const p2Keys = overrideP2 ?? p2Decision?.keys ?? p1Keys;
      const p1Result = updatePlayer(
        prev.players[0],
        p1Keys,
        deltaTime,
        prev.players[1],
        shieldManaTickRef.current[0],
        prev.hazardZones,
        prev.platforms,
        diagnostics
      );
      const p2Result = updatePlayer(
        prev.players[1],
        p2Keys,
        deltaTime,
        prev.players[0],
        shieldManaTickRef.current[1],
        prev.hazardZones,
        prev.platforms,
        diagnostics
      );
      shieldManaTickRef.current = [p1Result.newShieldTick, p2Result.newShieldTick];
      const players = [p1Result.player, p2Result.player];
      const nextClones = [];
      const cloneProjectiles = [];
      const cloneHitboxes = [];
      const cloneHazards = [];
      prev.clones.forEach((clone, index) => {
        if (clone.health <= 0) return;
        if (now - clone.createdAt > 6e3) return;
        const target = prev.players[clone.id === 1 ? 1 : 0];
        const controllerId = clone.aiControllerId ?? "clone:" + clone.id + ":" + clone.createdAt + ":" + index;
        const cloneOverride = runtime?.cloneControllers?.[clone.id];
        const decision = cloneOverride && evaluationState?.cloneModels[clone.id] ? cloneOverride.decide(controllerWorld, clone, evaluationState.cloneModels[clone.id], prev.aiState.controllers[controllerId]) : aiFrame ? decideAI(aiFrame, clone, learning.opponents[target.id], prev.aiState.controllers[controllerId]) : null;
        if (decision) controllers[controllerId] = decision.memory;
        let aiKeys = decision?.keys ?? emptyAIKeys();
        aiKeys = { ...aiKeys, g: false, h: false, enter: false, backslash: false };
        const cloneRes = updatePlayer(
          clone,
          aiKeys,
          deltaTime,
          target,
          0,
          prev.hazardZones,
          prev.platforms,
          diagnostics,
          controllerId
        );
        nextClones.push({ ...cloneRes.player, aiControllerId: controllerId });
        cloneProjectiles.push(...cloneRes.newProjectiles);
        cloneHitboxes.push(...cloneRes.newHitboxes);
        cloneHazards.push(...cloneRes.newHazards);
      });
      nextClones.push(...p1Result.newClones, ...p2Result.newClones);
      let projectiles = [...prev.projectiles, ...p1Result.newProjectiles, ...p2Result.newProjectiles, ...cloneProjectiles];
      const projectileStartPositions = new Map(
        projectiles.map((projectile) => [projectile.id, { x: projectile.x, y: projectile.y }])
      );
      let attackHitboxes = [...prev.attackHitboxes, ...p1Result.newHitboxes, ...p2Result.newHitboxes, ...cloneHitboxes];
      let hazardZones = [...prev.hazardZones];
      const newCoils = [...p1Result.newHazards, ...p2Result.newHazards, ...cloneHazards].filter((h) => h.type === "tesla-coil");
      if (newCoils.length > 0) {
        hazardZones = hazardZones.map((z) => {
          if (z.type === "tesla-coil" && newCoils.some((nc) => nc.ownerId === z.ownerId)) {
            return { ...z, duration: 0, createdAt: 0 };
          }
          return z;
        });
      }
      const newTraps = [...p1Result.newHazards, ...p2Result.newHazards, ...cloneHazards].filter((h) => h.type === "bear-trap");
      if (newTraps.length > 0) {
        hazardZones = hazardZones.map((z) => {
          if (z.type === "bear-trap" && newTraps.some((nt) => nt.ownerId === z.ownerId)) {
            return { ...z, duration: 0, createdAt: 0 };
          }
          return z;
        });
      }
      hazardZones = [...hazardZones, ...p1Result.newHazards, ...p2Result.newHazards, ...cloneHazards];
      if (diagnostics) {
        const activeIds = [];
        for (const item of [...projectiles, ...attackHitboxes]) {
          const key = item.ownerId + ":" + item.id;
          activeIds.push(key);
          if (!diagnostics.seenIds.includes(key)) diagnostics.attempts[item.ownerId - 1]++;
        }
        diagnostics.seenIds = activeIds;
        diagnostics.hitIds = diagnostics.hitIds.filter((id) => activeIds.includes(id));
      }
      const brokenVines = /* @__PURE__ */ new Set();
      const coilDamageMap = /* @__PURE__ */ new Map();
      projectiles = projectiles.map((proj) => advanceProjectile(proj, players[proj.ownerId - 1], now, deltaTime / 1e3, players[proj.ownerId === 1 ? 1 : 0]));
      const newlySpawnedProjectiles = [];
      const explosionEffects = prev.explosionEffects.filter((effect) => now - effect.createdAt < effect.duration);
      const emitExplosion = (proj, target) => {
        if (!proj.isExplosive) return;
        const start = projectileStartPositions.get(proj.id) ?? proj;
        const hitTime = target ? getProjectileCollisionTime(proj, start, target) ?? 1 : 1;
        const centerX = start.x + (proj.x - start.x) * hitTime + proj.width / 2;
        const centerY = start.y + (proj.y - start.y) * hitTime + proj.height / 2;
        const bounds = target ?? { x: 0, y: 0, width: ARENA.width, height: ARENA.height - ARENA.padding };
        const effect = createExplosionEffect(
          proj,
          Math.max(bounds.x, Math.min(centerX, bounds.x + bounds.width)),
          Math.max(bounds.y, Math.min(centerY, bounds.y + bounds.height)),
          now
        );
        explosionEffects.push(effect);
      };
      const createImpactZone = (proj, centerX, centerY, surface) => {
        const impact = projectileImpactZone(proj);
        if (!impact) return void 0;
        const zone = createHazardZone2(impact.type, proj.ownerId, 0, 0, impact.damage, impact.duration);
        if (impact.isNapalm) {
          zone.width = Math.max(proj.explosionRadius, proj.width / 2, proj.height / 2) * 2;
          zone.height = zone.width;
          zone.isNapalm = true;
        }
        zone.x = centerX - zone.width / 2;
        zone.y = surface ? surface.y - zone.height / 2 : centerY - zone.height / 2;
        if (surface && impact.type === "toxic-pool") {
          zone.x = Math.max(surface.x, Math.min(zone.x, surface.x + surface.width - zone.width));
        }
        hazardZones.push(zone);
        if (impact.type === "blizzard") {
          for (const player of players) {
            if (player.id !== proj.ownerId && checkCollision(
              zone.x,
              zone.y,
              zone.width,
              zone.height,
              player.x,
              player.y,
              PLAYER_SIZE,
              PLAYER_SIZE
            )) {
              player.isFrozen = true;
              player.frozenDuration = 750;
            }
          }
          nextClones.forEach((clone, index) => {
            if (clone.id !== proj.ownerId && checkCollision(
              zone.x,
              zone.y,
              zone.width,
              zone.height,
              clone.x,
              clone.y,
              PLAYER_SIZE,
              PLAYER_SIZE
            )) {
              nextClones[index].isFrozen = true;
              nextClones[index].frozenDuration = 750;
            }
          });
        }
        return zone;
      };
      projectiles = projectiles.filter((proj) => {
        diagnosticParent = entityDamageSource(diagnostics, proj, "direct");
        if (now - proj.createdAt > proj.lifetime) return false;
        const previousPosition = projectileStartPositions.get(proj.id) ?? { x: proj.x, y: proj.y };
        for (const platform of prev.platforms) {
          if (checkProjectileCollision(proj, previousPosition, platform)) {
            if (proj.type === "flask") {
              emitExplosion(proj, platform);
              const contact = getProjectileCollisionTime(proj, previousPosition, platform) ?? 1;
              createImpactZone(
                proj,
                previousPosition.x + (proj.x - previousPosition.x) * contact + proj.width / 2,
                previousPosition.y + (proj.y - previousPosition.y) * contact + proj.height / 2,
                platform
              );
              return false;
            }
            if (proj.hasGravity && proj.type !== "meteor") {
              emitExplosion(proj, platform);
              const contact = getProjectileCollisionTime(proj, previousPosition, platform) ?? 1;
              createImpactZone(
                proj,
                previousPosition.x + (proj.x - previousPosition.x) * contact + proj.width / 2,
                previousPosition.y + (proj.y - previousPosition.y) * contact + proj.height / 2,
                platform
              );
              return false;
            }
          }
        }
        if (proj.type === "blizzard-stone" && proj.y + proj.height >= ARENA.height - ARENA.padding) {
          emitExplosion(proj, { x: 0, y: ARENA.height - ARENA.padding, width: ARENA.width, height: ARENA.padding });
          createImpactZone(
            proj,
            proj.x + proj.width / 2,
            ARENA.height - ARENA.padding - proj.height / 2,
            { x: 0, y: ARENA.height - ARENA.padding, width: ARENA.width, height: ARENA.padding }
          );
          return false;
        }
        const isOutOfBounds = proj.x + proj.width < 0 || proj.x > ARENA.width || proj.y + proj.height < 0 || proj.y > ARENA.height;
        if (isOutOfBounds) {
          const targetPlayer = players[proj.ownerId === 1 ? 1 : 0];
          const hitsPlayer = !targetPlayer.isEvading && !targetPlayer.isInvulnerable && checkProjectileCollision(proj, previousPosition, {
            x: targetPlayer.x,
            y: targetPlayer.y,
            width: PLAYER_SIZE,
            height: PLAYER_SIZE
          });
          const hitsClone = nextClones.some(
            (clone) => clone.id !== proj.ownerId && !clone.isEvading && !clone.isInvulnerable && checkProjectileCollision(proj, previousPosition, {
              x: clone.x,
              y: clone.y,
              width: PLAYER_SIZE,
              height: PLAYER_SIZE
            })
          );
          if (!hitsPlayer && !hitsClone) {
            emitExplosion(proj);
            const impactX = proj.x + proj.width / 2;
            const impactY = proj.y + proj.height / 2;
            createImpactZone(proj, impactX, impactY);
            return false;
          }
        }
        const victim = players[proj.ownerId === 1 ? 1 : 0];
        const canHitVictim = !victim.isEvading && !victim.isInvulnerable && !(projectilePierces(proj, "player") && now - (proj.lastHitTime[victim.id] || 0) < (proj.type === "large-snowball" ? 50 : 100)) && (proj.type !== "bat" || !(proj.returnPhase === "returning" ? proj.hasHitReturn : proj.hasHitForward));
        let bodyTime = canHitVictim ? getProjectileCollisionTime(proj, previousPosition, { ...victim, width: PLAYER_SIZE, height: PLAYER_SIZE }) ?? Infinity : Infinity;
        for (const clone of nextClones) {
          if (clone.id !== proj.ownerId && !clone.isEvading && !clone.isInvulnerable && !(projectilePierces(proj, "player") && now - (proj.lastHitTime[clone.id] || 0) < (proj.type === "large-snowball" ? 50 : 100)) && (proj.type !== "bat" || !proj.hasHitForward)) {
            bodyTime = Math.min(bodyTime, getProjectileCollisionTime(
              proj,
              previousPosition,
              { ...clone, width: PLAYER_SIZE, height: PLAYER_SIZE }
            ) ?? Infinity);
          }
        }
        let firstSword;
        let swordTime = Infinity;
        if (proj.canBeDeflected) {
          for (const hitbox of attackHitboxes) {
            if (hitbox.ownerId === proj.ownerId || !hitbox.canDeflectProjectiles || now - hitbox.createdAt > hitbox.duration) continue;
            const time = getProjectileCollisionTime(proj, previousPosition, hitbox);
            if (time !== null && time < swordTime) {
              swordTime = time;
              firstSword = hitbox;
            }
          }
        }
        let vine;
        let vineTime = Infinity;
        if (mapId === "jungle") {
          for (const candidate of prev.vineShields) {
            if (!activeVine(candidate, now) || brokenVines.has(candidate.id)) continue;
            const time = getProjectileCollisionTime(proj, previousPosition, candidate);
            if (time !== null && time < vineTime) {
              vineTime = time;
              vine = candidate;
            }
          }
        }
        const hitCoil = findProjectileCoilContact(proj, hazardZones, previousPosition);
        const coilTime = hitCoil ? getProjectileCollisionTime(proj, previousPosition, hitCoil) ?? Infinity : Infinity;
        const worldContacts = [
          ...vine ? [{ kind: "vine", time: vineTime }] : [],
          ...hitCoil ? [{ kind: "coil", time: coilTime }] : []
        ].sort((a, b) => a.time - b.time);
        const bodyBlockTime = projectilePierces(proj, "player") ? Infinity : bodyTime;
        for (const contact of worldContacts) {
          if (contact.time >= Math.min(bodyBlockTime, swordTime)) break;
          if (contact.kind === "vine" && vine) {
            brokenVines.add(vine.id);
            const x = previousPosition.x + (proj.x - previousPosition.x) * vineTime + proj.width / 2;
            const y = previousPosition.y + (proj.y - previousPosition.y) * vineTime + proj.height / 2;
            emitExplosion(proj, vine);
            createImpactZone(proj, x, y);
            if (!projectilePierces(proj, "vine")) return false;
          } else if (contact.kind === "coil" && hitCoil) {
            const x = previousPosition.x + (proj.x - previousPosition.x) * coilTime + proj.width / 2;
            const y = previousPosition.y + (proj.y - previousPosition.y) * coilTime + proj.height / 2;
            emitExplosion(proj, hitCoil);
            createImpactZone(proj, x, y);
            coilDamageMap.set(hitCoil.id, (coilDamageMap.get(hitCoil.id) || 0) + proj.damage);
            if (projectilePierces(proj, "coil")) {
              proj.hitCoilIds = [...proj.hitCoilIds || [], hitCoil.id];
            } else {
              return false;
            }
          }
        }
        if (firstSword && swordTime < bodyTime) {
          recordBlocked(diagnostics, { id: firstSword.ownerId, isClone: diagnostics?.entityClones[firstSword.id] }, proj.damage, "attack");
          proj.x = previousPosition.x + (proj.x - previousPosition.x) * swordTime;
          proj.y = previousPosition.y + (proj.y - previousPosition.y) * swordTime;
          proj.velocityX *= -1;
          proj.ownerId = firstSword.ownerId;
          recordMeleeDeflection(diagnostics, firstSword.id);
          const source = entityDamageSource(diagnostics, firstSword, "direct");
          if (source.action) recordEntityAction(diagnostics, proj, source.action, source.actionId ?? firstSword.id, source.isClone);
          return true;
        }
        const timeSinceCreated = now - proj.createdAt;
        const isReturningToOwner = proj.isReturning && (proj.type === "bat" ? proj.returnPhase === "returning" : timeSinceCreated > proj.lifetime * BAT_RETURN_FRACTION);
        const opponentId = proj.ownerId === 1 ? 2 : 1;
        const targetPlayerIndex = opponentId - 1;
        const playerTarget = players[targetPlayerIndex];
        if (proj.type === "bat") {
          const phaseAlreadyHit = isReturningToOwner ? proj.hasHitReturn : proj.hasHitForward;
          const contacts = !phaseAlreadyHit && !playerTarget.isEvading && !playerTarget.isInvulnerable ? [{
            target: playerTarget,
            playerIndex: targetPlayerIndex,
            cloneIndex: -1,
            time: getProjectileCollisionTime(
              proj,
              previousPosition,
              { x: playerTarget.x, y: playerTarget.y, width: PLAYER_SIZE, height: PLAYER_SIZE }
            ) ?? Infinity
          }] : [];
          if (!isReturningToOwner && !phaseAlreadyHit) nextClones.forEach((clone, cloneIndex) => {
            if (clone.id === proj.ownerId || clone.isEvading || clone.isInvulnerable) return;
            const time = getProjectileCollisionTime(
              proj,
              previousPosition,
              { x: clone.x, y: clone.y, width: PLAYER_SIZE, height: PLAYER_SIZE }
            );
            if (time !== null) contacts.push({ target: clone, playerIndex: -1, cloneIndex, time });
          });
          contacts.sort((a, b) => a.time - b.time);
          const contact = contacts[0];
          if (contact) {
            const target = contact.target;
            if (target.isShielding && shieldFacesX(target, previousPosition.x + proj.width / 2)) {
              recordBlocked(diagnostics, target, proj.damage);
              return false;
            }
            const damageRes = applyDamage(target, proj.damage, false, entityDamageSource(diagnostics, proj, "direct"));
            recordHit(diagnostics, proj.id, proj.ownerId, damageRes.dealt);
            if (contact.playerIndex >= 0) players[contact.playerIndex] = damageRes.player;
            else nextClones[contact.cloneIndex] = damageRes.player;
            if (isReturningToOwner) proj.hasHitReturn = true;
            else proj.hasHitForward = true;
            const ownerIndex = proj.ownerId - 1;
            if (players[ownerIndex].character?.id === "reaper" && damageRes.dealt > 0) {
              const regenMultiplier = players[ownerIndex].isUsingUltimate ? 0.33 : 0.15;
              setHealth(players[ownerIndex], Math.min(
                players[ownerIndex].maxHealth,
                players[ownerIndex].health + damageRes.dealt * regenMultiplier
              ), entityDamageSource(diagnostics, proj, "direct"));
              proj.damageAccumulated = (proj.damageAccumulated || 0) + damageRes.dealt;
            }
            return true;
          }
        } else {
          if (!isReturningToOwner) {
            const playerTime = !playerTarget.isEvading && !playerTarget.isInvulnerable ? getProjectileCollisionTime(
              proj,
              previousPosition,
              { x: playerTarget.x, y: playerTarget.y, width: PLAYER_SIZE, height: PLAYER_SIZE }
            ) ?? Infinity : Infinity;
            let hitCloneIndex = -1;
            let cloneTime = Infinity;
            nextClones.forEach((clone, index) => {
              if (clone.id === proj.ownerId || clone.isEvading || clone.isInvulnerable) return;
              const time = getProjectileCollisionTime(
                proj,
                previousPosition,
                { x: clone.x, y: clone.y, width: PLAYER_SIZE, height: PLAYER_SIZE }
              );
              if (time !== null && time < cloneTime) {
                cloneTime = time;
                hitCloneIndex = index;
              }
            });
            const hitPlayer = playerTime <= cloneTime && playerTime < Infinity;
            if (hitPlayer) {
              hitCloneIndex = -1;
            }
            if (hitPlayer || hitCloneIndex !== -1) {
              const target = hitPlayer ? playerTarget : nextClones[hitCloneIndex];
              let currentTarget = { ...target };
              if (currentTarget.isShielding) {
                const fromFront = shieldFacesX(currentTarget, previousPosition.x + proj.width / 2);
                if (fromFront) {
                  recordBlocked(diagnostics, currentTarget, proj.damage);
                  if (proj.canBeDeflected) {
                    proj.velocityX *= -1;
                    proj.ownerId = currentTarget.id;
                    recordEntityAction(
                      diagnostics,
                      proj,
                      "defense",
                      diagnostics?.activeActionIds[diagnosticPlayerKey(currentTarget) + ":defense"] ?? "defense:" + now + ":" + currentTarget.id,
                      currentTarget.isClone
                    );
                    return true;
                  }
                  emitExplosion(proj, { x: target.x, y: target.y, width: PLAYER_SIZE, height: PLAYER_SIZE });
                  return false;
                }
              }
              const targetRect = { x: target.x, y: target.y, width: PLAYER_SIZE, height: PLAYER_SIZE };
              emitExplosion(proj, targetRect);
              const impactTime = getProjectileCollisionTime(proj, previousPosition, targetRect) ?? 1;
              const impactX = previousPosition.x + (proj.x - previousPosition.x) * impactTime + proj.width / 2;
              const impactY = previousPosition.y + (proj.y - previousPosition.y) * impactTime + proj.height / 2;
              createImpactZone(proj, impactX, impactY);
              if (proj.type === "blizzard-stone" && hazardZones.at(-1)?.type === "blizzard" && checkCollision(
                hazardZones.at(-1).x,
                hazardZones.at(-1).y,
                hazardZones.at(-1).width,
                hazardZones.at(-1).height,
                currentTarget.x,
                currentTarget.y,
                PLAYER_SIZE,
                PLAYER_SIZE
              )) {
                currentTarget.isFrozen = true;
                currentTarget.frozenDuration = 750;
              }
              if (players[proj.ownerId - 1].character?.id === "archer" && now - proj.createdAt > 360) {
                if (proj.type === "arrow" || proj.type === "poison-arrow") {
                  const bonusDamage = proj.damage * 0.15;
                  const bonusRes = applyDamage(currentTarget, bonusDamage, false, entityDamageSource(diagnostics, proj, "direct"));
                  currentTarget = bonusRes.player;
                }
              }
              let finalDamage = proj.damage;
              if (players[proj.ownerId - 1].character?.id === "hunter" && currentTarget.health <= currentTarget.maxHealth * 0.5) {
                finalDamage *= 1.15;
              }
              if (currentTarget.isMarked && currentTarget.markOwnerId === proj.ownerId) {
                finalDamage *= 1.25;
              }
              const damageRes = applyDamage(currentTarget, finalDamage, false, entityDamageSource(diagnostics, proj, "direct"));
              recordHit(diagnostics, proj.id, proj.ownerId, damageRes.dealt);
              currentTarget = damageRes.player;
              const ownerIndex = proj.ownerId - 1;
              proj.lastHitTime[currentTarget.id] = now;
              if (players[proj.ownerId - 1].character?.id === "ice-mage" && !currentTarget.isFrozen) {
                if (proj.type === "snowball") {
                  currentTarget.freezeGauge = (currentTarget.freezeGauge || 0) + 1;
                  currentTarget.lastHitByIceMage = now;
                } else if (proj.type === "large-snowball") {
                  if (random("combat") < 0.33) {
                    currentTarget.freezeGauge = (currentTarget.freezeGauge || 0) + 1;
                  }
                  currentTarget.lastHitByIceMage = now;
                }
              }
              if (players[ownerIndex].character?.id === "reaper" && damageRes.dealt > 0) {
                const regenMultiplier = players[ownerIndex].isUsingUltimate ? 0.33 : 0.15;
                setHealth(players[ownerIndex], Math.min(
                  players[ownerIndex].maxHealth,
                  players[ownerIndex].health + damageRes.dealt * regenMultiplier
                ), entityDamageSource(diagnostics, proj, "direct"));
                proj.damageAccumulated = (proj.damageAccumulated || 0) + damageRes.dealt;
              }
              if (proj.type === "net") {
                currentTarget.isMarked = true;
                currentTarget.markDuration = 5e3;
                currentTarget.markOwnerId = proj.ownerId;
                const owner = players[proj.ownerId - 1];
                const pullDirX = owner.x - currentTarget.x;
                const pullDirY = (owner.y - currentTarget.y) * 0.5;
                const dist = Math.sqrt(pullDirX * pullDirX + pullDirY * pullDirY);
                if (dist > 20) {
                  const pullForce = 1200;
                  currentTarget.knockbackVelocityX = pullDirX / dist * pullForce;
                  currentTarget.knockbackVelocityY = -300;
                  currentTarget.velocityX = 0;
                  currentTarget.isGrounded = false;
                  currentTarget.isStunned = true;
                  currentTarget.stunDuration = 200;
                }
              }
              if (currentTarget.isMarked && currentTarget.markOwnerId === proj.ownerId) {
                const existingSlow = currentTarget.isSlowed ? currentTarget.slowAmount : 0;
                if (existingSlow < 0.2) {
                  currentTarget.isSlowed = true;
                  currentTarget.slowAmount = 0.2;
                  currentTarget.slowDuration = 1e3;
                } else if (currentTarget.isSlowed && currentTarget.slowAmount === 0.2) {
                  currentTarget.slowDuration = 1e3;
                }
              }
              if (proj.type === "large-fireball" && players[ownerIndex].character?.id === "mage") {
                if (!currentTarget.isGrounded) {
                  const bonusDamage = proj.damage * 0;
                  const bonusRes = applyDamage(currentTarget, bonusDamage, false, entityDamageSource(diagnostics, proj, "direct"));
                  currentTarget = bonusRes.player;
                }
                for (let i = 0; i < 5; i++) {
                  const xOffset = 0 + (i - 2) * 40;
                  const meteorProj = createProjectile2(
                    "meteor",
                    proj.ownerId,
                    proj.x + proj.width / 2 + xOffset,
                    0,
                    // Start from top
                    0,
                    750,
                    proj.damage * 0.3
                    // Adjusted damage for 5 meteors
                  );
                  newlySpawnedProjectiles.push(meteorProj);
                }
              }
              if (proj.isNapalm && damageRes.dealt > 0) {
                currentTarget.isBurning = true;
                currentTarget.burnDuration = 3e3;
                currentTarget.burnDamagePerTick = proj.burnDamage ?? proj.damage * 0.075;
                currentTarget.burnIsNapalm = true;
                currentTarget.burnOwner = proj.ownerId;
                if (diagnostics) diagnostics.dotSources["burn:" + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, proj, "burn");
                currentTarget.lastBurnTick = now;
              }
              if (players[ownerIndex].character?.id === "mage" && players[ownerIndex].mageUltimateDuration > 0 && damageRes.dealt > 0) {
                currentTarget.isBurning = true;
                currentTarget.burnDuration = 3e3;
                currentTarget.burnIsNapalm = false;
                currentTarget.burnDamagePerTick = players[ownerIndex].character.attackDamage * 0.1;
                currentTarget.burnOwner = proj.ownerId;
                if (diagnostics) diagnostics.dotSources["burn:" + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, proj, "burn");
                currentTarget.lastBurnTick = now;
              }
              if (proj.isPoisonous) {
                if (diagnostics) {
                  diagnostics.poisonOwners[diagnosticPlayerKey(currentTarget)] = proj.ownerId;
                  diagnostics.dotSources["poison:" + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, proj, "poison");
                }
                currentTarget.isPoisoned = true;
                currentTarget.poisonDuration = proj.poisonDuration;
              }
              if (proj.slowAmount > 0) {
                currentTarget.isSlowed = true;
                let slowAmt = proj.slowAmount;
                const inBlizzard = hazardZones.some(
                  (z) => z.type === "blizzard" && checkCollision(currentTarget.x, currentTarget.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
                );
                if (inBlizzard) {
                  slowAmt *= 1.5;
                }
                currentTarget.slowAmount = slowAmt;
                currentTarget.slowDuration = proj.slowDuration;
              }
              if (proj.stunDuration > 0 && proj.type === "electric-orb") {
                currentTarget.isStunned = true;
                currentTarget.stunDuration = proj.stunDuration;
              }
              if (proj.knockback > 0) {
                const knockbackDir = proj.velocityX > 0 ? 1 : -1;
                let kbForce = proj.knockback * 10;
                const inBlizzard = hazardZones.some(
                  (z) => z.type === "blizzard" && checkCollision(currentTarget.x, currentTarget.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
                );
                if (inBlizzard) {
                  kbForce *= 1.5;
                }
                currentTarget.knockbackVelocityX = knockbackDir * kbForce;
              }
              if (proj.isSwapMissile) {
                const attacker = players[proj.ownerId - 1];
                const victim2 = currentTarget;
                const tempX = attacker.x;
                const tempY = attacker.y;
                players[proj.ownerId - 1].x = victim2.x;
                players[proj.ownerId - 1].y = victim2.y;
                currentTarget.x = tempX;
                currentTarget.y = tempY;
              }
              if (proj.isHackUltimate) {
                currentTarget.isHacked = true;
                currentTarget.hackedDuration = 4e3;
              }
              if (hitPlayer) players[targetPlayerIndex] = currentTarget;
              else nextClones[hitCloneIndex] = currentTarget;
              if (proj.isHackUltimate) return false;
              if (proj.isReturning) {
                if (timeSinceCreated < proj.lifetime * 0.35) {
                  return true;
                }
              }
              if (projectilePierces(proj, "player")) {
                return true;
              }
              return false;
            }
          }
        }
        if (proj.isReturning) {
          const owner = players[proj.ownerId - 1];
          const timeSinceCreated2 = now - proj.createdAt;
          if (proj.type === "bat" ? proj.returnPhase === "returning" : timeSinceCreated2 > proj.lifetime * BAT_RETURN_FRACTION) {
            if (checkCollision(
              proj.x,
              proj.y,
              proj.width,
              proj.height,
              owner.x,
              owner.y,
              PLAYER_SIZE,
              PLAYER_SIZE
            )) {
              if (proj.type === "bat") {
                const baseHeal = 0;
                const bonusHeal = (proj.damageAccumulated || 0) * 0.6;
                const totalHeal = baseHeal + bonusHeal;
                if (totalHeal > 0) {
                  setHealth(players[proj.ownerId - 1], Math.min(
                    players[proj.ownerId - 1].maxHealth,
                    players[proj.ownerId - 1].health + totalHeal
                  ), entityDamageSource(diagnostics, proj, "direct"));
                }
              } else {
                const healAmount = (proj.damageAccumulated || 0) * 0.6;
                if (healAmount > 0) {
                  setHealth(players[proj.ownerId - 1], Math.min(
                    players[proj.ownerId - 1].maxHealth,
                    players[proj.ownerId - 1].health + healAmount
                  ), entityDamageSource(diagnostics, proj, "direct"));
                }
              }
              return false;
            }
          }
        }
        return true;
      });
      projectiles = [...projectiles, ...newlySpawnedProjectiles];
      attackHitboxes = attackHitboxes.filter((hitbox) => {
        if (now - hitbox.createdAt > hitbox.duration) return false;
        const hitCoil = findMeleeCoilContact(hitbox, hazardZones);
        if (hitCoil) {
          coilDamageMap.set(hitCoil.id, (coilDamageMap.get(hitCoil.id) || 0) + hitbox.damage);
        }
        const targetIndex = hitbox.ownerId === 1 ? 1 : 0;
        const playerTarget = players[targetIndex];
        if (diagnostics?.pendingMelee[hitbox.id]) recordMeleeContact(
          diagnostics,
          hitbox.id,
          checkCollision(hitbox.x, hitbox.y, hitbox.width, hitbox.height, playerTarget.x, playerTarget.y, PLAYER_SIZE, PLAYER_SIZE) || nextClones.some((clone) => clone.id !== hitbox.ownerId && checkCollision(
            hitbox.x,
            hitbox.y,
            hitbox.width,
            hitbox.height,
            clone.x,
            clone.y,
            PLAYER_SIZE,
            PLAYER_SIZE
          ))
        );
        const hitPlayer = !playerTarget.isEvading && !playerTarget.isInvulnerable && checkCollision(
          hitbox.x,
          hitbox.y,
          hitbox.width,
          hitbox.height,
          playerTarget.x,
          playerTarget.y,
          PLAYER_SIZE,
          PLAYER_SIZE
        );
        let hitCloneIndex = -1;
        if (!hitPlayer) {
          hitCloneIndex = nextClones.findIndex((c) => c.id !== hitbox.ownerId && !c.isEvading && !c.isInvulnerable && checkCollision(hitbox.x, hitbox.y, hitbox.width, hitbox.height, c.x, c.y, PLAYER_SIZE, PLAYER_SIZE));
        }
        if (hitPlayer || hitCloneIndex !== -1) {
          const target = hitPlayer ? playerTarget : nextClones[hitCloneIndex];
          let currentTarget = { ...target };
          if (currentTarget.isShielding) {
            const fromFront = shieldFacesX(currentTarget, hitbox.sourceX ?? players[hitbox.ownerId - 1].x + PLAYER_SIZE / 2);
            if (fromFront) {
              recordBlocked(diagnostics, currentTarget, hitbox.damage, "defense", hitbox.id);
              return true;
            }
          }
          let finalDamage = hitbox.damage;
          if (players[hitbox.ownerId - 1].character?.id === "hunter" && currentTarget.health <= currentTarget.maxHealth * 0.5) {
            finalDamage *= 1.15;
          }
          if (currentTarget.isMarked && currentTarget.markOwnerId === hitbox.ownerId) {
            finalDamage *= 1.25;
          }
          const damageRes = applyDamage(currentTarget, finalDamage, false, entityDamageSource(diagnostics, hitbox, "direct"));
          recordHit(diagnostics, hitbox.id, hitbox.ownerId, damageRes.dealt);
          currentTarget = damageRes.player;
          const ownerIndex = hitbox.ownerId - 1;
          if (players[ownerIndex].character?.id === "reaper" && damageRes.dealt > 0) {
            const regenMultiplier = players[ownerIndex].isUsingUltimate ? 0.33 : 0.15;
            setHealth(players[ownerIndex], Math.min(
              players[ownerIndex].maxHealth,
              players[ownerIndex].health + damageRes.dealt * regenMultiplier
            ), entityDamageSource(diagnostics, hitbox, "direct"));
          }
          if (players[ownerIndex].character?.id === "mage" && players[ownerIndex].mageUltimateDuration > 0 && damageRes.dealt > 0) {
            currentTarget.isBurning = true;
            currentTarget.burnDuration = 3e3;
            currentTarget.burnIsNapalm = false;
            currentTarget.burnDamagePerTick = players[ownerIndex].character.attackDamage * 0.075;
            currentTarget.burnOwner = hitbox.ownerId;
            if (diagnostics) diagnostics.dotSources["burn:" + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, hitbox, "burn");
            currentTarget.lastBurnTick = now;
          }
          currentTarget.knockbackVelocityX = (hitbox.x < currentTarget.x ? 1 : -1) * hitbox.knockback * 10;
          if (hitPlayer) players[targetIndex] = currentTarget;
          else nextClones[hitCloneIndex] = currentTarget;
          return false;
        }
        return true;
      });
      if (diagnostics) finishMeleeTrials(diagnostics, attackHitboxes.map((hitbox) => hitbox.id));
      const explosions = [];
      hazardZones = hazardZones.map((zone) => {
        diagnosticParent = entityDamageSource(diagnostics, zone, "zone");
        const zoneCopy = { ...zone };
        if (zoneCopy.type === "tesla-coil" && zoneCopy.health !== void 0) {
          const damage = coilDamageMap.get(zoneCopy.id) || 0;
          if (damage > 0) {
            zoneCopy.health -= damage;
          }
          if (zoneCopy.health <= 0) {
            const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
            const explosion = coilExplosionGeometry(zoneCopy, "destroyed");
            if (playerOverlapsRect(players[targetIndex], explosion)) {
              const target = players[targetIndex];
              players[targetIndex] = applyDamage(target, zoneCopy.damage * explosion.damageMultiplier, true, { kind: "zone", ownerId: zoneCopy.ownerId, entityId: zoneCopy.id, action: "ultimate" }).player;
              const coilCenterX = zoneCopy.x + zoneCopy.width / 2;
              const playerCenterX = target.x + PLAYER_SIZE / 2;
              players[targetIndex].knockbackVelocityX = (playerCenterX >= coilCenterX ? 1 : -1) * explosion.knockbackX;
              players[targetIndex].knockbackVelocityY = explosion.knockbackY;
              players[targetIndex].isGrounded = false;
            }
            explosions.push(createHazardZone2(
              "electric-explosion",
              zoneCopy.ownerId,
              zoneCopy.x + zoneCopy.width / 2 - 95,
              zoneCopy.y + zoneCopy.height / 2 - 95,
              0,
              300
            ));
            return null;
          }
        }
        if (zoneCopy.isNapalm) {
          const through = Math.min(now, zoneCopy.createdAt + zoneCopy.duration);
          while (through - zoneCopy.lastTick >= zoneCopy.tickRate) {
            zoneCopy.lastTick += zoneCopy.tickRate;
            for (let i = 0; i < 2; i++) {
              if (i !== zoneCopy.ownerId - 1 && checkCollision(
                zoneCopy.x,
                zoneCopy.y,
                zoneCopy.width,
                zoneCopy.height,
                players[i].x,
                players[i].y,
                PLAYER_SIZE,
                PLAYER_SIZE
              )) players[i] = applyDamage(players[i], zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone")).player;
            }
            nextClones.forEach((clone, index) => {
              if (clone.id !== zoneCopy.ownerId && checkCollision(
                zoneCopy.x,
                zoneCopy.y,
                zoneCopy.width,
                zoneCopy.height,
                clone.x,
                clone.y,
                PLAYER_SIZE,
                PLAYER_SIZE
              )) nextClones[index] = applyDamage(clone, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone")).player;
            });
          }
          return now - zoneCopy.createdAt > zoneCopy.duration ? null : zoneCopy;
        }
        if (now - zoneCopy.createdAt > zoneCopy.duration) {
          if (zoneCopy.type === "tesla-coil") {
            const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
            const explosion = coilExplosionGeometry(zoneCopy, "expired");
            if (playerOverlapsRect(players[targetIndex], explosion)) {
              const target = players[targetIndex];
              players[targetIndex] = applyDamage(target, zoneCopy.damage * explosion.damageMultiplier, true, { kind: "zone", ownerId: zoneCopy.ownerId, entityId: zoneCopy.id, action: "ultimate" }).player;
              const coilCenterX = zoneCopy.x + zoneCopy.width / 2;
              const playerCenterX = target.x + PLAYER_SIZE / 2;
              players[targetIndex].knockbackVelocityX = (playerCenterX >= coilCenterX ? 1 : -1) * explosion.knockbackX;
              players[targetIndex].knockbackVelocityY = explosion.knockbackY;
              players[targetIndex].isGrounded = false;
            }
            explosions.push(createHazardZone2(
              "electric-explosion",
              zoneCopy.ownerId,
              zoneCopy.x + zoneCopy.width / 2 - 95,
              zoneCopy.y + zoneCopy.height / 2 - 95,
              0,
              300
            ));
          }
          return null;
        }
        if (zoneCopy.type === "tesla-coil" && zoneCopy.health !== void 0 && zoneCopy.maxHealth !== void 0) {
          const selfDamageTick = zoneCopy.lastSelfDamage || zoneCopy.createdAt;
          if (now - selfDamageTick >= 250) {
            zoneCopy.health -= zoneCopy.maxHealth * 0.01;
            zoneCopy.lastSelfDamage = now;
          }
        }
        if (zoneCopy.type === "tesla-coil") {
          stepCoilMotion(zoneCopy, prev.platforms, deltaTime);
          const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
          const target = players[targetIndex];
          const dist = Math.hypot(
            zoneCopy.x + zoneCopy.width / 2 - (target.x + PLAYER_SIZE / 2),
            zoneCopy.y + zoneCopy.height / 2 - (target.y + PLAYER_SIZE / 2)
          );
          if (dist < (zoneCopy.attackRange || 150)) {
            if (!(zoneCopy.lastAttack && now - zoneCopy.lastAttack < (zoneCopy.attackCooldown || 200))) {
              zoneCopy.lastAttack = now;
              zoneCopy.lastAttackTarget = { x: target.x, y: target.y };
              players[targetIndex] = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone")).player;
            }
          }
        }
        if (zoneCopy.type === "bear-trap") {
          const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
          const target = players[targetIndex];
          if (checkCollision(
            zoneCopy.x,
            zoneCopy.y,
            zoneCopy.width,
            zoneCopy.height,
            target.x,
            target.y,
            PLAYER_SIZE,
            PLAYER_SIZE
          )) {
            players[targetIndex] = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone")).player;
            players[targetIndex].rootDuration = 2e3;
            players[targetIndex].isSlowed = true;
            players[targetIndex].slowAmount = 0.5;
            players[targetIndex].slowDuration = 4e3;
            return null;
          }
        }
        if (zoneCopy.type === "blizzard") {
          if (now - zoneCopy.lastTick >= zoneCopy.tickRate) {
            zoneCopy.lastTick = now;
            const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
            const target = players[targetIndex];
            if (checkCollision(
              zoneCopy.x,
              zoneCopy.y,
              zoneCopy.width,
              zoneCopy.height,
              target.x,
              target.y,
              PLAYER_SIZE,
              PLAYER_SIZE
            )) {
              const damageRes = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone"));
              players[targetIndex] = damageRes.player;
              if (!players[targetIndex].isFrozen) {
                if (random("combat") <= 0.1) {
                  players[targetIndex].freezeGauge = (players[targetIndex].freezeGauge || 0) + 1;
                }
                players[targetIndex].lastHitByIceMage = now;
              }
            }
          }
        } else if (zoneCopy.type === "fire-ring") {
          const owner = players[zoneCopy.ownerId - 1];
          zoneCopy.x = owner.x + PLAYER_SIZE / 2 - zoneCopy.width / 2;
          zoneCopy.y = owner.y + PLAYER_SIZE / 2 - zoneCopy.height / 2;
          if (now - zoneCopy.lastTick >= zoneCopy.tickRate) {
            zoneCopy.lastTick = now;
            const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
            const target = players[targetIndex];
            if (fireRingOverlapsPlayer(zoneCopy, target)) {
              players[targetIndex] = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone")).player;
            }
          }
        } else if (zoneCopy.type !== "tesla-coil" && zoneCopy.type !== "bear-trap" && now - zoneCopy.lastTick >= zoneCopy.tickRate) {
          zoneCopy.lastTick = now;
          for (let i = 0; i < 2; i++) {
            if (i !== zoneCopy.ownerId - 1) {
              if (checkCollision(
                zoneCopy.x,
                zoneCopy.y,
                zoneCopy.width,
                zoneCopy.height,
                players[i].x,
                players[i].y,
                PLAYER_SIZE,
                PLAYER_SIZE
              )) {
                players[i] = applyDamage(players[i], zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, "zone")).player;
              }
            }
          }
        }
        return zoneCopy;
      }).filter((zone) => zone !== null);
      hazardZones = [...hazardZones, ...explosions];
      for (let i = 0; i < 2; i++) {
        if (players[i].isFlying && players[i].character?.id === "reaper") {
          if (!players[i].trailPositions) {
            players[i].trailPositions = [];
          }
          const lastTrailTime = players[i].trailPositions[players[i].trailPositions.length - 1]?.timestamp || 0;
          if (now - lastTrailTime >= 50) {
            players[i].trailPositions.push({
              x: players[i].x + PLAYER_SIZE / 2,
              y: players[i].y + PLAYER_SIZE / 2,
              timestamp: now
            });
            if (players[i].trailPositions.length > 20) {
              players[i].trailPositions.shift();
            }
          }
          players[i].trailPositions = players[i].trailPositions.filter(
            (pos) => now - pos.timestamp < 1e3
          );
        }
      }
      for (let i = 0; i < 2; i++) {
        if (players[i].isFlying && players[i].character?.id === "reaper") {
          const targetIndex = i === 0 ? 1 : 0;
          const target = players[targetIndex];
          if (playerOverlapsRect(target, reaperContactGeometry(players[i]))) {
            if (!players[i].lastUltTick || now - (players[i].lastUltTick || 0) >= 100) {
              const damageMultiplier = prev.isOvertime ? 2 : 1;
              const baseDamage = players[i].character.attackDamage * (1 + players[i].damageBoost) * damageMultiplier;
              const ultimateSource = {
                kind: "direct",
                ownerId: players[i].id,
                action: "ultimate",
                actionId: diagnostics?.activeActionIds["player:" + players[i].id + ":ultimate"]
              };
              const damageRes = applyDamage(target, baseDamage * 0.1, true, ultimateSource);
              players[targetIndex] = damageRes.player;
              setHealth(players[i], Math.min(players[i].maxHealth, players[i].health + damageRes.dealt * 0.33), ultimateSource);
              players[i].lastUltTick = now;
              players[targetIndex].isSlowed = true;
              players[targetIndex].slowAmount = 0.15;
              players[targetIndex].slowDuration = 500;
            }
          }
        }
      }
      let {
        sandstormActive,
        sandstormDirection,
        sandstormTimer,
        nextSandstormTime,
        lightningStrikes,
        nextLightningTime,
        soulZones,
        nextSoulZoneTime,
        vineShields,
        nextVineTime,
        lastLavaDamage,
        fallingLeaves
      } = prev;
      if (mapId === "wasteland") {
        if (sandstormActive) {
          sandstormTimer -= deltaTime;
          if (sandstormTimer <= 0) {
            sandstormActive = false;
            nextSandstormTime = now + 1e4 + random("environment") * 1e4;
          } else {
            for (let i = 0; i < 2; i++) {
              if (now % 1500 < deltaTime) {
                const environmentHit = applyDamage(players[i], 1, true, { kind: "environment", ownerId: null });
                if (diagnostics) diagnostics.environmentDamage[i] += environmentHit.dealt;
                players[i] = environmentHit.player;
              }
              players[i].knockbackVelocityX += sandstormImpulse(now, deltaTime / 1e3, sandstormDirection);
              if (players[i].isGrounded && random("environment") < 0.1) {
                players[i].y -= 1;
              }
            }
          }
        } else if (now >= nextSandstormTime) {
          sandstormActive = true;
          sandstormDirection = random("environment") > 0.5 ? "right" : "left";
          sandstormTimer = 5e3;
        }
      }
      if (mapId === "graveyard") {
        if (now >= nextLightningTime) {
          const p1Height = ARENA.height - players[0].y;
          const p2Height = ARENA.height - players[1].y;
          const totalWeight = p1Height * p1Height + p2Height * p2Height;
          const targetPlayer = random("environment") < p1Height * p1Height / totalWeight ? 1 : 2;
          const target = players[targetPlayer - 1];
          lightningStrikes = [...lightningStrikes, {
            id: `lightning-${now}-${random("id")}`,
            x: target.x + PLAYER_SIZE / 2,
            targetPlayerId: targetPlayer,
            warningStart: now,
            struck: false
          }];
          nextLightningTime = now + 5e3 + random("environment") * 8e3;
        }
        lightningStrikes = lightningStrikes.map((strike) => {
          const elapsed = now - strike.warningStart;
          if (elapsed >= LIGHTNING_WARNING_MS && !strike.struck) {
            const strikeX = strike.x;
            for (let i = 0; i < 2; i++) {
              const px = players[i].x + PLAYER_SIZE / 2;
              if (Math.abs(px - strikeX) < LIGHTNING_RADIUS) {
                const environmentHit = applyDamage(players[i], 20, true, { kind: "environment", ownerId: null });
                if (diagnostics) diagnostics.environmentDamage[i] += environmentHit.dealt;
                players[i] = environmentHit.player;
                players[i].isStunned = true;
                players[i].stunDuration = 500;
                players[i].isSlowed = true;
                players[i].slowAmount = 0.2;
                players[i].slowDuration = 3e3;
              }
            }
            return { ...strike, struck: true };
          }
          return strike;
        }).filter((s) => now - s.warningStart < 2e3);
        if (now >= nextSoulZoneTime) {
          soulZones = [...soulZones, {
            id: `soul-${now}`,
            x: 100 + random("environment") * (ARENA.width - 250),
            y: 200 + random("environment") * 200,
            width: 200,
            height: 200,
            createdAt: now,
            duration: 6e3
          }];
          nextSoulZoneTime = now + 12e3 + random("environment") * 1e4;
        }
        soulZones = soulZones.filter((zone) => {
          if (now - zone.createdAt > zone.duration) return false;
          for (let i = 0; i < 2; i++) {
            if (checkCollision(
              zone.x,
              zone.y,
              zone.width,
              zone.height,
              players[i].x,
              players[i].y,
              PLAYER_SIZE,
              PLAYER_SIZE
            )) {
              if (now % 1e3 < deltaTime) {
                setHealth(players[i], Math.min(
                  players[i].maxHealth,
                  players[i].health + players[i].maxHealth * 0.01
                ), { kind: "environment", ownerId: null });
              }
              const bonusMana = players[i].character.manaRegen * 0.5 * (deltaTime / 1e3);
              players[i].mana = Math.min(players[i].maxMana, players[i].mana + bonusMana);
            }
          }
          return true;
        });
      }
      if (mapId === "jungle") {
        if (now >= nextVineTime) {
          const vineX = 50 + random("environment") * (ARENA.width - 100);
          vineShields = [...vineShields, {
            id: `vine-${now}`,
            x: vineX,
            y: 0,
            width: 48,
            height: 240 + random("environment") * 100,
            createdAt: now,
            duration: 12e3,
            hp: 1
          }];
          nextVineTime = now + 8e3 + random("environment") * 1e4;
        }
        vineShields = vineShields.filter((vine) => {
          if (vine.destroyedAt !== void 0) return now - vine.destroyedAt < VINE_FADE_MS;
          if (now - vine.createdAt > vine.duration) {
            vine.destroyedAt = now;
            return true;
          }
          if (vine.hp <= 0) return false;
          const hit = brokenVines.has(vine.id) ? -1 : projectiles.findIndex(
            (p) => checkCollision(vine.x, vine.y, vine.width, vine.height, p.x, p.y, p.width, p.height)
          );
          const hitByMelee = attackHitboxes.some(
            (hitbox) => checkCollision(
              vine.x,
              vine.y,
              vine.width,
              vine.height,
              hitbox.x,
              hitbox.y,
              hitbox.width,
              hitbox.height
            )
          );
          if (brokenVines.has(vine.id) || hit >= 0 || hitByMelee) {
            if (hit >= 0) {
              emitExplosion(projectiles[hit], vine);
              projectiles.splice(hit, 1);
            }
            vine.hp--;
            vine.destroyedAt = now;
            for (let l = 0; l < 4; l++) {
              fallingLeaves = [...fallingLeaves, {
                id: `leaf-${now}-${l}`,
                x: vine.x + random("cosmetic") * vine.width,
                y: vine.y,
                vx: (random("cosmetic") - 0.5) * 60,
                vy: 30 + random("cosmetic") * 40,
                rotation: random("cosmetic") * 360
              }];
            }
            return true;
          }
          return true;
        });
        fallingLeaves = fallingLeaves.map((leaf) => ({
          ...leaf,
          x: leaf.x + leaf.vx * (deltaTime / 1e3),
          y: leaf.y + leaf.vy * (deltaTime / 1e3),
          rotation: leaf.rotation + 90 * (deltaTime / 1e3)
        })).filter((leaf) => leaf.y < ARENA.height);
      }
      if (mapId === "volcano") {
        const newLastLavaDamage = [...lastLavaDamage];
        for (let i = 0; i < 2; i++) {
          const playerBottom = players[i].y + PLAYER_SIZE;
          if (playerBottom >= ARENA.height - ARENA.padding) {
            if (now - newLastLavaDamage[i] >= 500) {
              let lavaDamage = 15;
              if (players[i].isBurning) lavaDamage *= 1.2;
              const environmentHit = applyDamage(players[i], lavaDamage, true, { kind: "environment", ownerId: null });
              if (diagnostics) diagnostics.environmentDamage[i] += environmentHit.dealt;
              players[i] = environmentHit.player;
              players[i].velocityY = -900;
              players[i].y = ARENA.height - ARENA.padding - PLAYER_SIZE - 5;
              players[i].isBurning = true;
              players[i].burnDuration = 3e3;
              players[i].burnIsNapalm = false;
              players[i].burnDamagePerTick = 2;
              players[i].burnOwner = null;
              players[i].lastBurnTick = now;
              players[i].isFrozen = false;
              newLastLavaDamage[i] = now;
            }
          }
        }
        lastLavaDamage = newLastLavaDamage;
      }
      let roundWinner = null;
      if (players[0].health <= 0 && players[1].health <= 0) roundWinner = "draw";
      else if (players[0].health <= 0) roundWinner = 2;
      else if (players[1].health <= 0) roundWinner = 1;
      else if (roundTimeLimit > 0 && newTimeRemaining <= 0) {
        if (players[0].health === players[1].health) roundWinner = "draw";
        else roundWinner = players[0].health > players[1].health ? 1 : 2;
      }
      return {
        ...prev,
        ...evaluationState ? { evaluationState } : {},
        players,
        aiState: { learning, controllers, ...difficulty ? { difficulty } : {} },
        diagnostics,
        clones: nextClones,
        projectiles,
        explosionEffects,
        hazardZones,
        attackHitboxes,
        roundTimeRemaining: newTimeRemaining,
        isRoundActive: !roundWinner,
        roundWinner,
        sandstormActive,
        sandstormDirection,
        sandstormTimer,
        nextSandstormTime,
        lightningStrikes,
        nextLightningTime,
        soulZones,
        nextSoulZoneTime,
        vineShields,
        nextVineTime,
        lastLavaDamage,
        fallingLeaves
      };
    });
  };
  (0, import_react.useEffect)(() => {
    if (gameState.roundWinner && !roundEndingRef.current) {
      roundEndingRef.current = true;
      const timeoutId = setTimeout(() => {
        onRoundEnd(gameState.roundWinner);
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [gameState.roundWinner, onRoundEnd]);
  const gameLoopRef = (0, import_react.useRef)(gameLoop);
  (0, import_react.useEffect)(() => {
    gameLoopRef.current = gameLoop;
  });
  (0, import_react.useEffect)(() => {
    const interval = setInterval(() => gameLoopRef.current(), TICK_RATE);
    return () => clearInterval(interval);
  }, []);
  const resetRound = (0, import_react.useCallback)(() => {
    roundStartTimeRef.current = Date.now();
    pausedAtRef.current = null;
    shieldManaTickRef.current = [0, 0];
    roundEndingRef.current = false;
    setGameState((prev) => ({ ...createInitialEngineState(prev.evaluationState), aiState: {
      ...createAIRoundState(prev.aiState.learning),
      ...prev.aiState.difficulty ? { difficulty: createDifficultyRuntime(prev.aiState.difficulty.session) } : {}
    } }));
  }, [createInitialEngineState]);
  const togglePause = (0, import_react.useCallback)(() => {
    setGameState((prev) => {
      const pausedMs = prev.isPaused && pausedAtRef.current !== null ? Date.now() - pausedAtRef.current : 0;
      return {
        ...prev,
        isPaused: !prev.isPaused,
        projectiles: pausedMs ? prev.projectiles.map((p) => isRocket(p) ? { ...p, createdAt: p.createdAt + pausedMs } : p) : prev.projectiles,
        hazardZones: pausedMs ? prev.hazardZones.map((z) => z.isNapalm ? { ...z, createdAt: z.createdAt + pausedMs, lastTick: z.lastTick + pausedMs } : z) : prev.hazardZones,
        players: pausedMs ? prev.players.map((p) => p.isBurning ? { ...p, lastBurnTick: p.lastBurnTick + pausedMs } : p) : prev.players,
        clones: pausedMs ? prev.clones.map((p) => p.isBurning ? { ...p, lastBurnTick: p.lastBurnTick + pausedMs } : p) : prev.clones,
        aiState: { ...prev.aiState, learning: resetAILearningObservations(prev.aiState.learning) }
      };
    });
  }, []);
  return {
    gameState,
    setKeysRef,
    resetRound,
    togglePause
  };
};

// src/test/aiCpuScenes.ts
function cpuScene(count, character = "archer", mapId = "default", variant = 0) {
  const now = 1e4;
  const context = { now, random: () => 0.5 };
  const enemy = {
    ...createInitialPlayer(1, CHARACTERS[variant ? "gladiator" : "mage"]),
    x: variant ? 310 : 600,
    y: 440,
    facingRight: false,
    isShielding: !!variant
  };
  const player = {
    ...createInitialPlayer(2, CHARACTERS[character]),
    x: 200,
    y: 440,
    facingRight: !variant,
    lastGroundedTime: now,
    archerBurstRemaining: character === "archer" && variant ? 5 : 0,
    archerBurstCooldown: 0,
    attackCooldownRemaining: variant ? 16 : 0,
    isChargingSkill: character === "scientist" && !!variant
  };
  return {
    players: [enemy, player],
    now,
    deltaTime: 1e3 / 60,
    mapId,
    platforms: MAPS[mapId].platforms,
    projectiles: Array.from({ length: count }, (_, i) => ({
      ...createProjectile(
        variant && i % 3 === 0 ? "homing-rocket" : "fireball",
        1,
        250 + i % 20 * 24,
        80 + i % 5 * 65,
        -780,
        0,
        18,
        context
      ),
      id: "cost-shot-" + i
    })),
    hazardZones: variant ? [createHazardZone("tesla-coil", 1, 390, 440, 10, 1e4, context)] : [],
    attackHitboxes: [],
    roundTimeRemaining: 60,
    isOvertime: false,
    sandstormActive: mapId === "wasteland" && !!variant,
    sandstormDirection: "right",
    sandstormTimer: 1500,
    lightningStrikes: [],
    soulZones: [],
    vineShields: []
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AI_ATTACK_MODES,
  AI_DT,
  AI_ESTIMATION_LABELS,
  AI_FORECAST_LABELS,
  AI_HIDDEN_MODES,
  AI_INFO_LABELS,
  AI_INPUT_LABELS,
  AI_INTERNAL_MODES,
  AI_LEGACY_STORAGE_KEY,
  AI_PRESETS,
  AI_PRESET_COLORS,
  AI_PRESET_IDS,
  AI_PRESET_LABELS,
  AI_STEPS,
  AI_STORAGE_KEY,
  AI_TRAIT_LABELS,
  ARENA,
  BAT_RETURN_FRACTION,
  CHARACTERS,
  DEFAULT_PROJECTILE_LIFETIME_MS,
  DEFAULT_SETTINGS,
  FLOOR_Y,
  HOMING_ROCKET_SPEED,
  HUNTER_BULLET_LIFETIME_MS,
  LIGHTNING_RADIUS,
  LIGHTNING_WARNING_MS,
  MAPS,
  NAPALM_DURATION_MS,
  NAPALM_POOL_DURATION_MS,
  NEUTRAL_AI_TRAITS,
  NINJA_DASH_DISTANCE,
  NINJA_PARRY_MS,
  PLAYER_SIZE,
  POOL_SIZE,
  ROCKET_ACCELERATION_MS,
  ROCKET_EXPLOSION_RADIUS,
  ROCKET_HEIGHT,
  ROCKET_MAX_SPEED_FACTOR,
  ROCKET_SPEED,
  ROCKET_TURN_RATE,
  ROCKET_WIDTH,
  VINE_FADE_MS,
  activeVine,
  advanceProjectile,
  basicMeleeGeometry,
  basicProjectileLaunches,
  changeAIParameters,
  checkProjectileCollision,
  clampPlayerX,
  cloneAIParameters,
  coilExplosionGeometry,
  coilExposure,
  cpuScene,
  createAISettings,
  createAttackHitbox,
  createDifficultyRuntime,
  createDifficultySession,
  createExplosionEffect,
  createHazardZone,
  createInitialPlayer,
  createOpponentModel,
  createPerceptionMemory,
  createProjectile,
  decideAI,
  directShotOutcome,
  emptyAIKeys,
  fallStep,
  findMeleeCoilContact,
  findProjectileCoilContact,
  fireRingOverlapsPlayer,
  getProjectileCollisionTime,
  hazardProperties,
  hunterNetLaunch,
  hunterScatter,
  hunterSpacing,
  isRocket,
  loadAISettings,
  observeOpponent,
  overlapsPlayer,
  perceiveWorld,
  platformCollision,
  playerMoveSpeed,
  playerOverlapsRect,
  predictOpponent,
  prepareAIFrame,
  projectileImpactZone,
  projectilePierces,
  projectileProperties,
  reaperContactGeometry,
  resetObservation,
  resolveTraits,
  rocketeerShot,
  rootedCoilRescue,
  sandstormImpulse,
  saveAISettings,
  scientistOrbLaunch,
  selectAIPreset,
  shieldFacesX,
  singleCoilSurvivalContext,
  stepCoilMotion,
  stepDifficulty,
  stepPlayerCrowdControl,
  stepPlayerForces,
  stepPlayerMobilityBuffs,
  stepPlayerMovement,
  stepPlayerSlowAndRoot,
  stepProjectileMotion,
  useGameEngine
});
