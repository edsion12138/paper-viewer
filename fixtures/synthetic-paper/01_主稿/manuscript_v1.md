# Microfluidic Pore-Scale Observations of CO2-Brine Drainage in Synthetic Silica-Carbonate Micromodels

## Abstract

Understanding two-phase drainage and mineral dissolution in heterogeneous porous media is essential for subsurface carbon storage. Here we present an exploratory microfluidic study using three fabricated silica-carbonate micromodels (`SynCore-A1`, `SynCore-B2`, and `SynCore-C3`) flushed with CO2-saturated H2O at ambient laboratory temperature (25 °C) and 0.8 MPa. Optical microscopy captured rapid drainage fronts and gradual carbonate dissolution over 180 min. Effective porosity increased by 2.1% to 5.4% depending on initial throat geometry. Preliminary observations indicate that narrow channels in the low-permeability chip `SynCore-B2` contain permanently trapped pores that restrict fluid sweep efficiency during early injection.

## 1. Introduction

Geological storage of CO2 in deep saline aquifers relies on capillary trapping and geochemical interactions among CO2, H2O, and host minerals such as SiO2 and CaCO3. Core-flooding experiments provide bulk permeability measurements, yet they rarely resolve individual pore-throat events during reactive drainage. Transparent micromodels etched in fused SiO2 offer direct visual access to meniscus displacement and localized mineral dissolution. Previous synthetic studies mainly examined uniform pillar arrays, leaving bimodal pore networks less constrained. In this work, we evaluate how bimodal throat distributions control CO2-brine displacement and transient porosity evolution across three synthetic chip geometries (Fig. 1).

## 2. Methods

Three glass-etched micromodels coated with synthetic carbonate micro-grains were fabricated with nominal channel depths of 40 µm. Before injection, each chip was saturated with degassed H2O containing 0.5 mol/L NaCl. Supercritical-equilibrated CO2-brine was injected at a constant volumetric flow rate corresponding to a capillary number $Ca = \mu v / \gamma = 1.2 \times 10^{-5}$. Bright-field micrographs were acquired every 5 min at 2.5 µm/pixel resolution using a basic three-step imaging sequence (Fig. 1).

The effective advection-reaction rate along an idealized throat is approximated by the preliminary Peclet-Damkohler scaling relation:

$$R_{\mathrm{eff}} = k_s \, C_{\mathrm{CO2}} \left(1 - \frac{\phi_0}{\phi_{\mathrm{eff}}}\right)$$ (1)

where $k_s$ is the surface dissolution coefficient, $C_{\mathrm{CO2}}$ is dissolved CO2 concentration in H2O, and $\phi_0$ and $\phi_{\mathrm{eff}}$ denote initial and instantaneous effective porosity.

| Sample ID | Initial Porosity $\phi_0$ | Final Porosity $\phi_f$ | Permeability $k$ (mD) | Breakthrough Pressure (kPa) |
| :--- | :---: | :---: | :---: | :---: |
| SynCore-A1 | 0.28 | 0.30 | 142 | 18.5 |
| SynCore-B2 | 0.19 | 0.24 | 46 | 39.2 |
| SynCore-C3 | 0.34 | 0.36 | 215 | 12.8 |

## 3. Results

Time-lapse image stacks show that CO2-brine invasion follows preferential high-conductance pathways within the first 25 min. In `SynCore-A1` and `SynCore-C3`, the invasion front advances smoothly and reaches steady residual brine saturation near 0.31. By contrast, `SynCore-B2` exhibits intermittent Haines jumps and pronounced channeling (Fig. 2). Several narrow regions in `SynCore-B2` act as permanently trapped pores with negligible flow exchange during the 180 min experiment. Porosity increases monotonically in all three chips, with the largest relative gain occurring where carbonate coatings line high-velocity throats.

Fig. 1. Preliminary three-step microfluidic workflow illustrating chip fabrication, CO2-H2O injection, and bright-field image acquisition (`Fig01_Workflow.png`).

Fig. 2. Temporal evolution of effective porosity $\phi_{\mathrm{eff}}$ in synthetic micromodels during 180 min reactive drainage (`Fig02_PorosityTrend.png`).

## 4. Discussion

Our preliminary results confirm that pore-size contrast amplifies early channeling during CO2-H2O drainage. Regions with thin carbonate rims dissolve rapidly along the primary flow path, which increases local aperture and further focuses flow. Meanwhile, the rigid SiO2 matrix preserves the overall skeleton of the micromodel, preventing structural collapse even when $\phi_{\mathrm{eff}}$ rises by more than 4%. Future iterations will refine image registration and quantify uncertainty bounds across repeated injection runs.
