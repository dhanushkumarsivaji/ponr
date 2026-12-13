# NOTICE

PONR — Point of No Return. Pilot experiment and developer toolkit.

## Third-party material

- **PAN 2 reasoner policy** (`vendor/pan2/system_prompt.md`): Apache License 2.0, Copyright 2026 Mohamed bin Zayed
  University of Artificial Intelligence (MBZUAI), Institute of Foundation Models (IFM). Source and pinned commit in
  `vendor/pan2/SOURCE.md`. License and notice text are retained in that folder, unchanged.
- **PAN 2 / FastPAN2** are the models under test. They are not redistributed here.

## Prior art credited in every report

- FlipTest, arXiv:2611.19822 (Google DeepMind): boundary minimal pairs and control-group layout.
- GeoFlip, arXiv:2610.42002. PhysResponse, arXiv:2611.24419. WorldTruth, arXiv:2612.11851. CureWM, arXiv:2610.09134.
- PAN 2, arXiv:2611.38268 (IFM).

These citations are from the specification; they have not been independently re-verified by this implementation.

## npm dependencies

Installed from the public npm registry (see `package.json` and `package-lock.json`): zod, typescript, tsx, vitest, vite,
@vitejs/plugin-react, react, react-dom and their type packages. Each carries its own license.
