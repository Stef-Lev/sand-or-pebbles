import assert from "node:assert/strict";
import { test } from "node:test";
import { validateBeach, RequestError } from "../lib/validation.mjs";
import Beach from "../lib/models/beach.mjs";
import { GET, POST } from "../app/api/beaches/route.js";
import { PUT } from "../app/api/beaches/[id]/route.js";
import { withApiErrors } from "../lib/api.mjs";
import {
  createDemoBeach,
  findDemoBeach,
  getDemoState,
  DEMO_COOKIE_PREFIX,
} from "../lib/demo.mjs";
import {
  catalogResponse,
  catalogSurface,
  catalogWater,
  directionsUrl,
  filterBeaches,
  findDuplicateBeach,
  hasCoordinates,
  normalizedBeachKey,
  getFacilityLabels,
} from "../lib/catalog.mjs";

const base = { title: "Example shore", location: "Fictional example" };

test("optional catalog metadata preserves legacy payloads and supports clearing", () => {
  assert.deepEqual(validateBeach(base), base);
  assert.deepEqual(
    validateBeach({
      ...base,
      region: "crete",
      latitude: 35.4,
      longitude: 24.1,
      facilities: ["parking", "shade", "parking"],
    }),
    {
      ...base,
      region: "crete",
      latitude: 35.4,
      longitude: 24.1,
      facilities: ["parking", "shade"],
    },
  );

  assert.deepEqual(
    validateBeach({
      ...base,
      region: "",
      latitude: "",
      longitude: "",
      facilities: [],
    }),
    {
      ...base,
      region: null,
      latitude: null,
      longitude: null,
      facilities: [],
    },
  );
});

test("facility labels are localized and unsupported legacy tags are omitted", () => {
  assert.deepEqual(getFacilityLabels(["parking", "unknown"]), ["Parking"]);
  assert.deepEqual(getFacilityLabels(["parking"], "el"), ["Στάθμευση"]);
  assert.deepEqual(getFacilityLabels(null), []);
});

test("coordinates must be paired finite numbers in explicit Greece bounds", () => {
  for (const coordinates of [
    { latitude: 35.4 },
    { longitude: 24.1 },
    { latitude: null, longitude: 24.1 },
    { latitude: "35.4", longitude: 24.1 },
    { latitude: NaN, longitude: 24.1 },
    { latitude: 35.4, longitude: Infinity },
    { latitude: 34.79, longitude: 24.1 },
    { latitude: 41.81, longitude: 24.1 },
    { latitude: 35.4, longitude: 19.19 },
    { latitude: 35.4, longitude: 29.71 },
  ]) {
    assert.throws(
      () => validateBeach({ ...base, ...coordinates }),
      RequestError,
    );
  }
  for (const coordinates of [
    { latitude: 34.8, longitude: 19.2 },
    { latitude: 41.8, longitude: 29.7 },
  ]) {
    assert.deepEqual(validateBeach({ ...base, ...coordinates }), {
      ...base,
      ...coordinates,
    });
  }
  for (const metadata of [
    { region: "not-a-region" },
    { region: {} },
    { facilities: "parking" },
    { facilities: ["invented"] },
    { facilities: [null] },
  ])
    assert.throws(() => validateBeach({ ...base, ...metadata }), RequestError);
});

const beaches = [
  {
    _id: "a",
    title: "Ακτή  Ήλιου",
    location: "Κρήτη",
    region: "crete",
    description: "Quiet bay",
    sandQuality: 1,
    waterQuality: 5,
    facilities: ["parking", "shade"],
    community: {
      surfaceMode: 5,
      waterAverage: 3.5,
      ratingAverage: 4.2,
      ratingCount: 3,
    },
  },
  {
    _id: "b",
    ...base,
    region: "cyclades",
    sandQuality: 1,
    waterQuality: 5,
    facilities: ["parking"],
  },
  { _id: "c", title: "Unrated shore", location: "Example" },
];

test("search is accent/whitespace insensitive and all selected filters combine", () => {
  assert.equal(
    filterBeaches(beaches, new URLSearchParams("q=ακτη ηλιου"))[0]._id,
    "a",
  );
  assert.equal(
    filterBeaches(beaches, new URLSearchParams("q=QUIET"))[0]._id,
    "a",
  );
  const params = new URLSearchParams(
    "region=crete&surface=5&water=3&facility=parking&facility=shade",
  );
  assert.deepEqual(
    filterBeaches(beaches, params).map((beach) => beach._id),
    ["a"],
  );
  assert.equal(
    filterBeaches(beaches, new URLSearchParams("facilities=parking,shade"))
      .length,
    1,
  );
  assert.equal(
    filterBeaches(beaches, new URLSearchParams("facility=lifeguards")).length,
    0,
  );
});

test("community water/surface override original observations with legacy fallback", () => {
  assert.equal(catalogSurface(beaches[0]), 5);
  assert.equal(catalogWater(beaches[0]), 3.5);
  assert.equal(catalogSurface(beaches[1]), 1);
  assert.deepEqual(
    filterBeaches(beaches, new URLSearchParams("water=4")).map(
      (beach) => beach._id,
    ),
    ["b"],
  );
  assert.deepEqual(
    filterBeaches(beaches, new URLSearchParams("surface=1")).map(
      (beach) => beach._id,
    ),
    ["b"],
  );
  assert.equal(catalogWater(beaches[2]), null);
  const tied = {
    ...beaches[1],
    community: { surfaceCount: 2, surfaceMode: null },
  };
  assert.equal(catalogSurface(tied), null);
  assert.deepEqual(filterBeaches([tied], new URLSearchParams("surface=1")), []);
});

test("catalog never exposes hidden beaches, including unpaged results", () => {
  const hidden = { ...beaches[1], hidden: true };
  assert.deepEqual(catalogResponse([hidden]), []);
  assert.equal(
    catalogResponse([hidden], new URLSearchParams("page=1")).total,
    0,
  );
});

test("catalog pagination is explicit, bounded and counts only filtered results", () => {
  assert.ok(Array.isArray(catalogResponse(beaches)));
  assert.ok(
    Array.isArray(catalogResponse(beaches, new URLSearchParams("pageSize=1"))),
  );
  assert.deepEqual(
    catalogResponse(
      beaches,
      new URLSearchParams("page=2&pageSize=1&facility=parking"),
    ),
    {
      beaches: [beaches[1]],
      total: 2,
      page: 2,
      pageSize: 1,
    },
  );
  assert.deepEqual(
    catalogResponse(beaches, new URLSearchParams("page=9&pageSize=1")),
    {
      beaches: [],
      total: 3,
      page: 9,
      pageSize: 1,
    },
  );
  assert.equal(
    catalogResponse(beaches, new URLSearchParams("page=-1&pageSize=1000"))
      .pageSize,
    100,
  );
  assert.equal(
    catalogResponse(beaches, new URLSearchParams("page=NaN&pageSize=0")).page,
    1,
  );
});

test("duplicate normalization includes Greek accents and excludes the edited record", () => {
  const alternate = { title: "  ΑΚΤΗ ΗΛΙΟΥ ", location: "κρητη" };
  assert.equal(normalizedBeachKey(beaches[0]), normalizedBeachKey(alternate));
  assert.equal(findDuplicateBeach(beaches, alternate)._id, "a");
  assert.equal(findDuplicateBeach(beaches, alternate, "a"), undefined);
  assert.equal(
    findDuplicateBeach(beaches, { ...alternate, location: "Elsewhere" }),
    undefined,
  );
});

test("model save and update guards reject legacy unkeyed duplicates before writing", async (t) => {
  t.mock.method(Beach, "find", () => ({ lean: async () => beaches }));
  await assert.rejects(
    Beach.create({ title: "ακτη ηλιου", location: "ΚΡΗΤΗ" }),
    (error) => error instanceof RequestError && error.status === 409,
  );
  await assert.rejects(
    Beach.findOneAndUpdate(
      { _id: "507f1f77bcf86cd799439011" },
      { $set: { title: "ακτη ηλιου", location: "ΚΡΗΤΗ" } },
    ),
    (error) => error instanceof RequestError && error.status === 409,
  );
});

test("maps and directions never invent coordinates for legacy or fictional beaches", () => {
  assert.equal(hasCoordinates(base), false);
  assert.equal(directionsUrl(base), null);
  assert.equal(directionsUrl({ ...base, latitude: 35.4, longitude: 0 }), null);
  const beach = { ...base, latitude: 35.4, longitude: 24.1 };
  assert.equal(hasCoordinates(beach), true);
  const url = new URL(directionsUrl(beach));
  assert.equal(url.hostname, "www.openstreetmap.org");
  assert.equal(url.searchParams.get("route"), ";35.4,24.1");
});

test("listing API preserves arrays, pages community-filtered results and rejects demo duplicates", async (t) => {
  const keys = ["NODE_ENV", "DEV_DEMO_MODE", "BETTER_AUTH_URL"];
  const env = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const cache = globalThis.sandOrPebblesAuth;
  const previousCache = { promise: cache.promise, mode: cache.mode };
  const previousDemo = globalThis.sandOrPebblesDemo;
  t.after(() => {
    for (const key of keys) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    Object.assign(cache, previousCache);
    if (previousDemo === undefined) delete globalThis.sandOrPebblesDemo;
    else globalThis.sandOrPebblesDemo = previousDemo;
  });
  process.env.NODE_ENV = "development";
  process.env.DEV_DEMO_MODE = "true";
  process.env.BETTER_AUTH_URL = "http://localhost";
  delete globalThis.sandOrPebblesDemo;
  cache.mode = "demo";
  cache.promise = Promise.resolve({
    api: { getSession: async () => ({ user: { id: "owner" } }) },
  });
  const beach = createDemoBeach(
    {
      ...base,
      sandQuality: 1,
      waterQuality: 5,
      facilities: ["parking"],
    },
    "owner",
  );
  createDemoBeach(
    { title: "Hidden example", location: "Fictional", hidden: true },
    "owner",
  );
  getDemoState().reviews = new Map([
    [
      "review",
      {
        _id: "review",
        beachId: beach._id,
        rating: 4,
        sandQuality: 5,
        waterQuality: 3,
      },
    ],
  ]);
  const headers = {
    cookie: `${DEMO_COOKIE_PREFIX}.session_token=unit-test`,
    origin: "http://localhost",
  };
  const list = await (
    await GET(
      new Request("http://localhost/api/beaches?mine=true", { headers }),
    )
  ).json();
  assert.equal(list.data.length, 1);
  assert.equal(list.data[0].community.ratingAverage, 4);
  const paged = await (
    await GET(
      new Request(
        "http://localhost/api/beaches?page=1&surface=5&facility=parking",
      ),
    )
  ).json();
  assert.equal(paged.data.total, 1);
  assert.equal(paged.data.beaches[0]._id, beach._id);
  const noMatch = await (
    await GET(new Request("http://localhost/api/beaches?page=1&water=5"))
  ).json();
  assert.equal(noMatch.data.total, 0);
  const duplicate = await POST(
    new Request("http://localhost/api/beaches", {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: " EXAMPLE  SHORE ",
        location: "fictional example",
      }),
    }),
  );
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, "catalog.errors.duplicate");
  const context = { params: Promise.resolve({ id: beach._id }) };
  const updateRequest = (body) =>
    new Request(`http://localhost/api/beaches/${beach._id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(body),
    });
  const selfUpdate = await PUT(
    updateRequest({
      title: " EXAMPLE  SHORE ",
      location: "fictional example",
      region: "crete",
      latitude: 35.4,
      longitude: 24.1,
    }),
    context,
  );
  assert.equal(selfUpdate.status, 200);
  assert.equal((await selfUpdate.json()).data.region, "crete");
  const before = findDemoBeach(beach._id);
  const conflictingUpdate = await PUT(
    updateRequest({
      title: " HIDDEN EXAMPLE ",
      location: " FICTIONAL ",
    }),
    context,
  );
  assert.equal(conflictingUpdate.status, 409);
  assert.equal(
    (await conflictingUpdate.json()).code,
    "catalog.errors.duplicate",
  );
  assert.deepEqual(findDemoBeach(beach._id), before);
});

test("Mongo unique conflicts become localized HTTP 409 responses", async () => {
  const handler = withApiErrors(async () => {
    throw Object.assign(new Error("duplicate key"), {
      name: "MongoServerError",
      code: 11000,
    });
  });
  const response = await handler(
    new Request("http://localhost/api/beaches", {
      headers: { cookie: "sand-or-pebbles-locale=el" },
    }),
  );
  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.code, "catalog.errors.duplicate");
  assert.match(body.message, /Υπάρχει ήδη παραλία/);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});
