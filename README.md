# React Native Nightly Tests 🌑🌓🌔🌕🌖🌗

[![Check Nightlies](https://github.com/react-native-community/nightly-tests/actions/workflows/check-nightly.yml/badge.svg)](https://github.com/react-native-community/nightly-tests/actions/workflows/check-nightly.yml)
[![Website Deployment](https://github.com/react-native-community/nightly-tests/actions/workflows/deploy-website.yml/badge.svg)](https://github.com/react-native-community/nightly-tests/actions/workflows/deploy-website.yml)

Automated GitHub Actions workflows for testing React Native ecosystem libraries against nightly builds.

## Overview

This repository contains GitHub Actions workflows that automatically test **popular React Native OSS libraries** against React Native **nightly builds**. The system runs daily to catch breaking changes early and ensure ecosystem compatibility with upcoming React Native releases.

Specifically this repo will:

- Start tests when React Native dispatches a `nightly-published` event after publishing to npm, using the exact published version
- Run a daily fallback check **at 6:15 AM UTC** to detect publication failures; an unfinished publisher defers tests to its publication event
- Deduplicate automatic cron/publication test runs by exact version; manual dispatches and pushes can rerun tests, including failed attempts
- Testing the latest `react-native@nightly` build against a list of popular libraries, such as:
  - `react-native-async-storage`
  - `react-native-gesture-handler`
  - `react-native-reanimated`
  - And many more...
- Run a build for both Android and iOS
- Send a Discord message for failure alerts and status updates
- Store results in Firebase for historical tracking and run comparison to identify newly broken or recovered libraries

### How to apply?

If you're a library maintainer, you can now sign up to be part of our nightly testing to make sure your library will keep on working. Read more in the Discussions and Proposals discussion:

- https://github.com/react-native-community/discussions-and-proposals/discussions/931

### Website

The test results are also published on the website, which is available on the following address:

- https://react-native-community.github.io/nightly-tests/

To learn more about website app, see [the README file](./website/README.md) in the `website` directory.

## Contributing

The repository includes Bun tests for the workflow scripts. To run the tests locally, use the following commands:

```bash
bun install --frozen-lockfile
bun run test
```

### Working with Patch Files

Some libraries may require modifications to the React Native template (e.g., editing pod files, manifest files) to work properly with nightly builds. For detailed instructions on creating and applying patch files, see the [Patch Instructions](patch.md) guide.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
