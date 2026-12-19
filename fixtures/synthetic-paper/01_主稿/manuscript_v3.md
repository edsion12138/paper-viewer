# Microfluidic Pore-Scale Observations of CO2-Brine Drainage in Synthetic Silica-Carbonate Micromodels

## Abstract

Coupled two-phase drainage and carbonate dissolution in bimodal porous media govern sweep efficiency during subsurface CO2 storage. We quantify pore-scale displacement in three synthetic silica-carbonate micromodels (`SynCore-A1`, `SynCore-B2`, and `SynCore-C3`) flooded with CO2-equilibrated H2O at 25 °C and 0.8 MPa over 180 min. Triplicate optical runs with sub-pixel registration and 4-voxel connectivity verification constrain effective porosity ($\phi_{\mathrm{eff}}$) growth and breakthrough pressure across contrasting throat geometries. Net porosity rises by 2.4% to 5.1% (±0.3%), concentrated along preferential channels. While reactive widening improves conductance in `SynCore-A1` and `SynCore-C3`, `SynCore-B2` retains non-percolating throats below the 4-voxel connectivity threshold throughout the 180 min window.

## 1. Introduction

Geological carbon storage in saline formations depends on capillary trapping and coupled reactions among CO2, H2O, and host minerals such as SiO2 and CaCO3. Core-flooding experiments resolve bulk permeability changes but average across competing pore-throat events. Transparent SiO2 micromodels with synthetic carbonate coatings enable direct tracking of meniscus snap-off and localized aperture widening under controlled boundary conditions. Whereas earlier synthetic benchmarks emphasized uniform pillar arrays, heterogeneous reservoirs commonly contain bimodal throat networks that amplify reactive channeling. Here we quantify how throat bimodality regulates drainage topology, breakthrough pressure, and transient $\phi_{\mathrm{eff}}$ across three synthetic micromodels (Fig. 1).

## 2. Methods

Three fused-SiO2 micromodels coated with synthetic CaCO3 micro-grains were etched to a uniform channel depth of 40 ± 1 µm. Each chip was vacuum-saturated with degassed H2O (0.5 mol/L NaCl) before injecting CO2-equilibrated brine at $Ca = \mu v / \gamma = 1.2 \times 10^{-5}$. Bright-field frames were acquired every 3 min at 2.0 µm/pixel in triplicate runs. Our updated pipeline integrates rigid sub-pixel registration, illumination normalization, and a 4-voxel connectivity quality check to bound segmentation uncertainty (Fig. 1).

The normalized reactive-transport evolution of effective porosity follows the first-order kinetic balance:

$$\frac{d\phi_{\mathrm{eff}}}{dt} = k_r \, a_v \, \left(1 - \frac{C}{C_{\mathrm{eq}}}\right) \exp\!\left(-\frac{E_a}{RT}\right)$$ (1)

where $k_r$ is the apparent dissolution rate constant, $a_v$ is reactive specific surface area, $C / C_{\mathrm{eq}}$ is the local carbonate saturation ratio in CO2-H2O fluid, and $E_a / (RT)$ is the dimensionless activation barrier.

| Sample ID | Initial Porosity $\phi_0$ | Final Porosity $\phi_f$ | Permeability $k$ (mD) | Breakthrough Pressure (kPa) | Dissolution Rate ($10^{-4}\ \mathrm{min}^{-1}$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| SynCore-A1 | 0.28 ± 0.01 | 0.30 ± 0.01 | 142 ± 6 | 18.5 ± 0.8 | 1.3 ± 0.2 |
| SynCore-B2 | 0.19 ± 0.01 | 0.24 ± 0.01 | 46 ± 4 | 39.2 ± 1.4 | 2.8 ± 0.3 |
| SynCore-C3 | 0.34 ± 0.01 | 0.36 ± 0.01 | 215 ± 9 | 12.8 ± 0.6 | 1.1 ± 0.2 |

## 3. Results

Registered time-lapse sequences confirm that CO2-brine establishes a stable percolating backbone within 20 min in `SynCore-A1` and `SynCore-C3`, yielding residual brine saturations of 0.31 ± 0.02 and 0.27 ± 0.02, respectively. In `SynCore-B2`, elevated capillary entry thresholds trigger episodic Haines jumps and pronounced flow focusing (Fig. 2). Between 30 and 120 min, localized CaCO3 removal widens the dominant channel by 16 ± 2%, whereas non-percolating throats below the 4-voxel connectivity threshold remained filled with residual brine throughout the 180 min injection window. After 140 min, porosity growth plateaus in all three chips with ±0.008 replicate spread as accessible coatings along active channels become depleted (Fig. 2).

Fig. 1. Four-stage microfluidic workflow illustrating SiO2 chip fabrication, CO2-H2O reactive drainage, sub-pixel registration, and 4-voxel connectivity quality control (`Fig01_Workflow.png`).

Fig. 2. Effective porosity $\phi_{\mathrm{eff}}$ trajectories with ±1σ replicate error bands for `SynCore-A1`, `SynCore-B2`, and `SynCore-C3` over 180 min of reactive CO2-H2O drainage (`Fig02_PorosityTrend.png`).

## 4. Discussion

Triplicate observations confirm that bimodal throat contrast controls both drainage topology and reactive feedback. Dissolution focuses along high-velocity pathways where fresh CO2-H2O continuously renews local undersaturation, reinforcing channeling in `SynCore-B2`. Crucially, chemical buffering of the CO2-H2O-SiO2 interface suppresses secondary grain detachment once the local pH stabilizes above 5.4, preserving the SiO2 framework against structural collapse. Reporting stagnant regions strictly within the 2.0 µm optical resolution and 4-voxel connectivity threshold avoids unverified claims of absolute hydraulic isolation while providing reproducible pore-scale benchmarks for reactive-transport simulators.
