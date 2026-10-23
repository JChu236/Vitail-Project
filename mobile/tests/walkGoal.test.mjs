import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const configSource = await readFile(new URL('../src/services/walkGoalConfig.js', import.meta.url), 'utf8');
const breeds = JSON.parse(await readFile(new URL('../src/data/breeds.json', import.meta.url), 'utf8'));

let goalSource = await readFile(new URL('../src/services/walkGoal.js', import.meta.url), 'utf8');
// Inline the two relative imports so the combined text has none left — a
// data: URL module can't resolve a relative specifier against anything.
goalSource = goalSource
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]\.\/walkGoalConfig(?:\.js)?['"];?\s*\n?/, `${configSource}\n`)
  .replace(
    /import\s+breeds\s+from\s*['"]\.\.\/data\/breeds\.json['"];?\s*\n?/,
    `const breeds = ${JSON.stringify(breeds)};\n`,
  );

const {
  getBreedById,
  deriveSizeClass,
  resolveBreedTraits,
  puppyMinutesPerSession,
  walkGoalFromTraits,
  suggestWalkGoal,
  goalRangeFromTraits,
  suggestWalkGoalRange,
  isSummer,
} = await import(`data:text/javascript;base64,${Buffer.from(goalSource).toString('base64')}`);

function byName(name) {
  const breed = breeds.find((b) => b.name.toLowerCase() === name.toLowerCase());
  assert.ok(breed, `fixture breeds.json must include "${name}"`);
  return breed;
}

// 1. Large, energy 4, adult, moderate, not brachy -> capped at 5.0km, 60min.
test('large energy-4 adult moderate is capped at the 5km max', () => {
  const r = walkGoalFromTraits({ sizeClass: 'large', energy: 4, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.cappedAtMax, true);
  assert.equal(r.km, 5.0);
  assert.equal(r.minutes, 60);
});

// 2. Pug: small, energy 3, adult, moderate, brachycephalic -> 1.5km, 35min.
test('small energy-3 brachycephalic adult gives 35min and 1.5km (pace capped)', () => {
  const r = walkGoalFromTraits({
    sizeClass: 'small',
    energy: 3,
    brachycephalic: true,
    ageMonths: 24,
    exerciseLevel: 'moderate',
  });
  assert.equal(r.minutes, 35);
  assert.equal(r.km, 1.5);
  assert.equal(r.paceKmh, 3.0);
  assert.equal(r.isUpperLimit, true);
});
test('Pug breed record reproduces the same 35min / 1.5km result', () => {
  const pug = byName('Pug');
  const r = suggestWalkGoal({ breedId: pug.id, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.minutes, 35);
  assert.equal(r.km, 1.5);
});

// 3. Labrador Retriever: large, energy 5 -> 90min=7.5km capped to 60min, 5.0km.
test('Labrador Retriever (large, energy 5) is capped at 5.0km, 60min', () => {
  const lab = byName('Labrador Retriever');
  const r = suggestWalkGoal({ breedId: lab.id, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.cappedAtMax, true);
  assert.equal(r.km, 5.0);
  assert.equal(r.minutes, 60);
});

// 4. Border Collie: medium, energy 5 -> 90min=6.0km capped to 75min, 5.0km.
test('Border Collie (medium, energy 5) is capped at 5.0km, 75min', () => {
  const collie = byName('Border Collie');
  const r = suggestWalkGoal({ breedId: collie.id, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.cappedAtMax, true);
  assert.equal(r.km, 5.0);
  assert.equal(r.minutes, 75);
});

// 5. Medium, energy 3 -> 55min, 3.5km.
test('medium energy-3 adult moderate gives 55min, 3.5km', () => {
  const r = walkGoalFromTraits({ sizeClass: 'medium', energy: 3, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.minutes, 55);
  assert.equal(r.km, 3.5);
});

// 6. Small, energy 5: 75 raised to floor 90 -> 90min, 4.5km (not capped).
test('small energy-5 is raised to the energy-5 floor of 90 minutes', () => {
  const r = walkGoalFromTraits({ sizeClass: 'small', energy: 5, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.minutes, 90);
  assert.equal(r.km, 4.5);
  assert.equal(r.cappedAtMax, false);
});

// 7. Small, energy 3, low: 42.5 raised to floor 45 -> 45min, 2.0km.
test('small energy-3 low exercise is raised to the energy-3 floor of 45 minutes', () => {
  const r = walkGoalFromTraits({ sizeClass: 'small', energy: 3, ageMonths: 24, exerciseLevel: 'low' });
  assert.equal(r.minutes, 45);
  assert.equal(r.km, 2.0);
});

// 8. Large, energy 3, high: 69 lowered to ceiling 60 -> 60min, 5.0km (not capped).
test('large energy-3 high exercise is lowered to the energy-3 ceiling and lands exactly at 5km', () => {
  const r = walkGoalFromTraits({ sizeClass: 'large', energy: 3, ageMonths: 24, exerciseLevel: 'high' });
  assert.equal(r.minutes, 60);
  assert.equal(r.km, 5.0);
  assert.equal(r.cappedAtMax, false);
});

// 9. Large, energy 4, senior (ageMonths>=84): 75x0.7=52.5 -> 50min, 4.0km.
test('large energy-4 senior gives 50min, 4.0km', () => {
  const r = walkGoalFromTraits({ sizeClass: 'large', energy: 4, ageMonths: 84, exerciseLevel: 'moderate' });
  assert.equal(r.lifeStage, 'senior');
  assert.equal(r.minutes, 50);
  assert.equal(r.km, 4.0);
});

// 10. Bulldog: medium, energy 3, brachy -> 35min, 1.5km.
test('medium energy-3 brachycephalic adult gives 35min, 1.5km', () => {
  const r = walkGoalFromTraits({
    sizeClass: 'medium',
    energy: 3,
    brachycephalic: true,
    ageMonths: 24,
    exerciseLevel: 'moderate',
  });
  assert.equal(r.minutes, 35);
  assert.equal(r.km, 1.5);
});
test('Bulldog breed record reproduces the same 35min / 1.5km result', () => {
  const bulldog = byName('Bulldog');
  const r = suggestWalkGoal({ breedId: bulldog.id, ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.minutes, 35);
  assert.equal(r.km, 1.5);
});

// 11. Puppy chart in isolation: ageMonths 3,4,5,6,9,11 -> 15,20,25,30,45,55. 12 is adult.
test('puppy chart gives the documented per-session minutes', () => {
  const expected = { 3: 15, 4: 20, 5: 25, 6: 30, 9: 45, 11: 55 };
  for (const [ageMonths, minutes] of Object.entries(expected)) {
    assert.equal(puppyMinutesPerSession(Number(ageMonths)), minutes);
  }
});
test('ageMonths 12 is treated as adult, not puppy', () => {
  const r = walkGoalFromTraits({ sizeClass: 'medium', energy: 3, ageMonths: 12, exerciseLevel: 'moderate' });
  assert.equal(r.lifeStage, 'adult');
});

// 12. 4-month medium energy-3 puppy: 2x20=40min -> 2.66km -> 2.5km, isUpperLimit true.
test('4-month medium energy-3 puppy gives 2.5km and is flagged as an upper limit', () => {
  const r = walkGoalFromTraits({ sizeClass: 'medium', energy: 3, ageMonths: 4, exerciseLevel: 'moderate' });
  assert.equal(r.minutes, 40);
  assert.equal(r.km, 2.5);
  assert.equal(r.isUpperLimit, true);
});

// 13. Toy -> small, giant -> large size mapping.
test('toy maps to small and giant maps to large size class', () => {
  const toyBreed = breeds.find((b) => b.size === 'toy');
  const giantBreed = breeds.find((b) => b.size === 'giant');
  assert.ok(toyBreed, 'fixture must include a toy-size breed');
  assert.ok(giantBreed, 'fixture must include a giant-size breed');
  assert.equal(deriveSizeClass({ breedId: toyBreed.id }), 'small');
  assert.equal(deriveSizeClass({ breedId: giantBreed.id }), 'large');
});

// 14. Puppy minutes never exceed the adult target for the same dog.
test('puppy minutes never exceed what the same dog would get as an adult', () => {
  for (const sizeClass of ['small', 'medium', 'large']) {
    for (let energy = 1; energy <= 5; energy++) {
      for (const exerciseLevel of ['low', 'moderate', 'high']) {
        for (const brachycephalic of [false, true]) {
          for (const ageMonths of [1, 3, 6, 9, 11]) {
            const puppy = walkGoalFromTraits({ sizeClass, energy, brachycephalic, ageMonths, exerciseLevel });
            const adult = walkGoalFromTraits({ sizeClass, energy, brachycephalic, ageMonths: 24, exerciseLevel });
            assert.ok(
              puppy.minutes <= adult.minutes,
              `puppy minutes (${puppy.minutes}) exceeded adult (${adult.minutes}) for ${sizeClass}/${energy}/${exerciseLevel}/${brachycephalic}/${ageMonths}mo`,
            );
          }
        }
      }
    }
  }
});

// 15. "Other" at 8kg, 18kg, 30kg (adult, moderate) -> 2.5, 3.5, 5.0km, isDefault true.
test('"other" breed derives size class from weight and is flagged isDefault', () => {
  const cases = [
    [8, 2.5],
    [18, 3.5],
    [30, 5.0],
  ];
  for (const [weightKg, km] of cases) {
    const r = suggestWalkGoal({ breedId: 'other', weightKg, ageMonths: 24, exerciseLevel: 'moderate' });
    assert.equal(r.km, km);
    assert.equal(r.isDefault, true);
  }
});

// 16. "Other" at 8kg + brachy=true -> 35min, 1.5km.
test('"other" at 8kg and brachycephalic gives 35min, 1.5km', () => {
  const r = suggestWalkGoal({
    breedId: 'other',
    weightKg: 8,
    isBrachycephalic: true,
    ageMonths: 24,
    exerciseLevel: 'moderate',
  });
  assert.equal(r.minutes, 35);
  assert.equal(r.km, 1.5);
});

// 17. No dog ever exceeds 5.0km at any age/size/energy/exercise level.
test('no combination of traits ever exceeds the 5km max', () => {
  for (const sizeClass of ['small', 'medium', 'large']) {
    for (let energy = 1; energy <= 5; energy++) {
      for (const exerciseLevel of ['low', 'moderate', 'high']) {
        for (const brachycephalic of [false, true]) {
          for (const ageMonths of [1, 3, 6, 11, 24, 60, 90, 150]) {
            const r = walkGoalFromTraits({ sizeClass, energy, brachycephalic, ageMonths, exerciseLevel });
            assert.ok(
              r.km <= 5.0,
              `km ${r.km} exceeded 5.0 for ${sizeClass}/${energy}/${exerciseLevel}/${brachycephalic}/${ageMonths}mo`,
            );
          }
        }
      }
    }
  }
});

// 18. Unknown breed + no weight -> fall back to medium size class.
test('unknown breedId with no weight falls back to medium size class', () => {
  assert.equal(deriveSizeClass({ breedId: 'not-a-real-breed-id', weightKg: undefined }), 'medium');
  const r = suggestWalkGoal({ breedId: 'not-a-real-breed-id', ageMonths: 24, exerciseLevel: 'moderate' });
  assert.equal(r.isDefault, true);
});

// 19. Every breed in breeds.json returns a finite km at ageMonths 3, 24, 144.
test('every breed in breeds.json returns a finite, bounded km at puppy/adult/senior ages', () => {
  for (const breed of breeds) {
    for (const ageMonths of [3, 24, 144]) {
      const r = suggestWalkGoal({ breedId: breed.id, ageMonths, exerciseLevel: 'moderate' });
      assert.ok(Number.isFinite(r.km) && r.km > 0 && r.km <= 5.0, `${breed.id} at ${ageMonths}mo gave km=${r.km}`);
    }
  }
});

test('goalRangeFromTraits brackets the suggestion within [MIN_GOAL_KM, MAX_GOAL_KM]', () => {
  for (const sizeClass of ['small', 'medium', 'large']) {
    for (let energy = 1; energy <= 5; energy++) {
      for (const exerciseLevel of ['low', 'moderate', 'high']) {
        const r = goalRangeFromTraits({ sizeClass, energy, ageMonths: 24, exerciseLevel });
        assert.ok(
          r.min <= r.suggested,
          `min ${r.min} > suggested ${r.suggested} for ${sizeClass}/${energy}/${exerciseLevel}`,
        );
        assert.ok(
          r.suggested <= r.max,
          `suggested ${r.suggested} > max ${r.max} for ${sizeClass}/${energy}/${exerciseLevel}`,
        );
        assert.ok(r.min >= 0.5 && r.max <= 5.0);
      }
    }
  }
});
test('goalRangeFromTraits keeps a tight ceiling above the suggestion for puppies', () => {
  const r = suggestWalkGoalRange({ breedId: null, weightKg: 18, ageMonths: 4, exerciseLevel: 'moderate' });
  assert.ok(r.min <= r.suggested && r.suggested <= r.max);
  // The puppy max is a safety ceiling close above the suggestion, even though
  // the min (≈10 minutes at this dog's pace) can be much lower than that.
  assert.ok(r.max - r.suggested <= 1.5);
});
test("goalRangeFromTraits derives the minimum from ~10 minutes at the dog's own pace", () => {
  const r = goalRangeFromTraits({ sizeClass: 'large', energy: 3, ageMonths: 24, exerciseLevel: 'moderate' });
  // 10 min at 5.0 km/h = 0.833km, floored to the nearest 0.5 -> 0.5km.
  assert.equal(r.min, 0.5);
});

test('getBreedById finds a breed by id; "other" and unknown ids give null', () => {
  assert.equal(getBreedById('cavoodle').name, 'Cavoodle');
  assert.equal(getBreedById('other'), null);
  assert.equal(getBreedById('not-a-breed'), null);
  assert.equal(getBreedById(null), null);
});

test('resolveBreedTraits uses the breed, or falls back to weight and defaults', () => {
  const known = resolveBreedTraits({ breedId: 'cavoodle', weightKg: 9 });
  assert.equal(known.breed.id, 'cavoodle');
  assert.equal(known.isDefault, false);
  assert.ok(known.energy >= 1 && known.energy <= 5);

  // "Other": no breed, size from weight, middle energy, flat-faced only if the owner says so.
  const other = resolveBreedTraits({ breedId: 'other', weightKg: 35, isBrachycephalic: true });
  assert.equal(other.breed, null);
  assert.equal(other.isDefault, true);
  assert.equal(other.sizeClass, deriveSizeClass({ breedId: 'other', weightKg: 35 }));
  assert.equal(other.energy, 3);
  assert.equal(other.brachycephalic, true);
});

test('in the Australian summer (December to February) the suggestion adds heat advice, same distance', () => {
  const dog = { sizeClass: 'small', energy: 4, ageMonths: 60, exerciseLevel: 'moderate' };
  const january = walkGoalFromTraits({ ...dog, date: new Date(2027, 0, 15) });
  const december = walkGoalFromTraits({ ...dog, date: new Date(2026, 11, 1) });
  const june = walkGoalFromTraits({ ...dog, date: new Date(2026, 5, 15) });
  const summerNote = (r) => r.notes.some((n) => /summer/.test(n));
  assert.ok(summerNote(january) && summerNote(december));
  assert.ok(!summerNote(june));
  assert.equal(january.km, june.km, 'the suggested distance does not change');
  assert.equal(isSummer(new Date(2026, 1, 28)), true);
  assert.equal(isSummer(new Date(2026, 2, 1)), false);
});
