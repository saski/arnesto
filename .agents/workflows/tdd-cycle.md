---
description: Red-Green-Refactor cycle for rigorous Test-Driven Development.
---

# TDD Cycle Workflow

## Protocol
Use Red-Green-Refactor for new behavior and bug fixes whenever practical.
Keep repository-mandated tests. For documentation, mechanical changes, or an
exploratory spike where a failing behavior test is not meaningful, choose and
record the relevant verification instead of manufacturing a test.

### 1. RED (Failing Test)
-   **Step**: Write a SINGLE test case that targets the new functionality.
-   **Action**: Run the narrowest relevant test command for the affected area.
-   **Verify**: Ensure the test fails *for the expected reason*.

### 2. GREEN (Passing Test)
-   **Step**: Write the *minimum* amount of code required to pass the test.
-   **Action**: Run the test again.
-   **Verify**: Ensure the test passes.

### 3. REFACTOR (Clean Code)
-   **Step**: Improve code structure, naming, and remove duplication.
-   **Constraint**: Functionality must remain unchanged.
-   **Action**: Run the test (and related tests) again to ensure no regressions.

## Rules
-   **Baby Steps**: One test at a time.
-   **Behavior first**: In a TDD slice, observe the intended failure before implementing; do not weaken the acceptance contract to make generated code pass.
-   **Validation**: Run the repo's canonical validation command, `make check`, before committing meaningful changes.
