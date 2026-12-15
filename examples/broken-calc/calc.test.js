import { test } from "node:test";
import assert from "node:assert/strict";
import { add, subtract, multiply, divide } from "./calc.js";

test("add", () => assert.equal(add(2, 3), 5));
test("subtract", () => assert.equal(subtract(5, 3), 2));
test("multiply", () => assert.equal(multiply(4, 3), 12));
test("divide", () => assert.equal(divide(8, 2), 4));
test("divide by zero throws", () => assert.throws(() => divide(1, 0), /division by zero/));
