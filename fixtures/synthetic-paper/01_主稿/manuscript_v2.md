# Microfluidic Pore-Scale Observations of CO2-Brine Drainage in Synthetic Silica-Carbonate Micromodels

## Abstract

Coupled two-phase drainage and carbonate dissolution in bimodal porous media govern early sweep efficiency during subsurface CO2 storage. We investigate pore-scale displacement in three synthetic silica-carbonate micromodels (`SynCore-A1`, `SynCore-B2`, and `SynCore-C3`) flooded with CO2-equilibrated H2O at 25 °C and 0.8 MPa over 180 min. Replicate optical microscopy runs with sub-pixel registration quantify effective porosity ($\phi_{\mathrm{eff}}$) evolution and breakthrough pressure across contrasting throat geometries. Net porosity rises by 2.4% to 5.1% (±0.3%), driven primarily by localized dissolution along preferential channels. Although reactive widening enhances connectivity in `SynCore-A1` and `SynCore-C3`, `SynCore-B2` retains completely isolated throats that bypass brine displacement throughout the observation window.

## 1. Introduction

Geological carbon storage in saline formations depends on capillary trapping and reactive interactions among CO2, H2O, and framework minerals such as SiO2 and CaCO3. Conventional core-flooding resolves bulk permeability trends but averages over competing pore-throat mechanisms. Transparent SiO2 micromodels with controlled carbonate coatings allow direct observation of meniscus snap-off and aperture widening under reproducible boundary conditions. Whereas earlier synthetic benchmarks focused on monodisperse pillar lattices, natural reservoirs commonly exhibit bimodal throat distributions that redirect reactive flow. Here we quantify how throat bimodality regulates drainage paths, breakthrough pressure, and transient $\phi_{\mathrm{eff}}$ across three synthetic micromodels (Fig. 1).

## 2. Methods

Three fused-SiO2 micromodels with synthetic CaCO3 micro-coatings were etched to a uniform depth of 40 ± 1 µm. Each chip was vacuum-saturated with degassed H2O (0.5 mol/L NaCl) prior to injecting CO2-saturated brine at $Ca = \mu v / \gamma = 1.2 \times 10^{-5}$. Bright-field frames were collected every 3 min at 2.0 µm/pixel in triplicate runs. In this version, we added rigid sub-pixel frame registration and illumination normalization before binary phase segmentation (Fig. 1).

The normalized reactive-transport evolution of effective porosity is modeled by the first-order kinetic balance:

$$\frac{d\phi_{\mathrm{eff}}}{dt} = k_r \, a_v \, \left(1 - \frac{C}{C_{\mathrm{eq}}}\right) \exp\!\left(-\frac{E_a}{RT}\right)$$ (1)

where $k_r$ is the apparent dissolution rate constant, $a_v$ is reactive specific surface area, $C / C_{\mathrm{eq}}$ is the local saturation ratio of dissolved carbonate in CO2-H2O fluid, and $E_a / (RT)$ represents the dimensionless activation barrier.

| Sample ID | Initial Porosity $\phi_0$ | Final Porosity $\phi_f$ | Permeability $k$ (mD) | Breakthrough Pressure (kPa) | Dissolution Rate ($10^{-4}\ \mathrm{min}^{-1}$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| SynCore-A1 | 0.28 ± 0.01 | 0.30 ± 0.01 | 142 ± 6 | 18.5 ± 0.8 | 1.3 ± 0.2 |
| SynCore-B2 | 0.19 ± 0.01 | 0.24 ± 0.01 | 46 ± 4 | 39.2 ± 1.4 | 2.8 ± 0.3 |
| SynCore-C3 | 0.34 ± 0.01 | 0.36 ± 0.01 | 215 ± 9 | 12.8 ± 0.6 | 1.1 ± 0.2 |

## 3. Results

Registered image sequences confirm that CO2-brine establishes a stable percolating backbone within 20 min in `SynCore-A1` and `SynCore-C3`, achieving residual brine saturations of 0.31 ± 0.02 and 0.27 ± 0.02, respectively. In `SynCore-B2`, higher capillary entry thresholds induce episodic Haines jumps and strong flow focusing (Fig. 2). Between 30 and 120 min, rapid CaCO3 removal expands the primary pathway by 16%, whereas completely isolated throats remained filled with residual brine throughout the 180 min injection window. After 140 min, porosity growth decelerates in all chips as reactive coatings along active paths become depleted.

Fig. 1. Four-stage microfluidic imaging and registration workflow from SiO2 chip preparation and CO2-H2O drainage to sub-pixel frame alignment and segmentation (`Fig01_Workflow.png`).

Fig. 2. Effective porosity $\phi_{\mathrm{eff}}$ trajectories for `SynCore-A1`, `SynCore-B2`, and `SynCore-C3` over 180 min of reactive CO2-H2O drainage (`Fig02_PorosityTrend.png`).

## 4. Discussion

Triplicate measurements demonstrate that bimodal throat contrast governs both drainage topology and reactive feedback. Dissolution concentrates along high-velocity pathways where fresh CO2-H2O continuously renews local undersaturation, reinforcing flow channeling in `SynCore-B2`. Meanwhile, the inert SiO2 framework stabilizes the channel ceiling and limits mechanical deformation during rapid carbonate removal. However, interpreting low-contrast stagnant zones requires explicit resolution limits rather than absolute hydraulic isolation claims, and the role of pH buffering at the mineral interface warrants tighter quantitative discussion.
