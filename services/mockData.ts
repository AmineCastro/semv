import type { MockData } from '../types';

export const initialMockData: MockData = {
  species: [
    { id: 'esp-1', scientificName: 'Cedrus atlantica', commonName: 'Cèdre de l\'Atlas', genus: 'Cedrus', group: 'Conifère', seedingCoefficientKgPer1000Plants: 0.5, rawMaterialYield: 0.3, conservationDurationYears: 10 },
    { id: 'esp-2', scientificName: 'Pinus halepensis', commonName: 'Pin d\'Alep', genus: 'Pinus', group: 'Conifère', seedingCoefficientKgPer1000Plants: 0.2, rawMaterialYield: 0.4, conservationDurationYears: 5 },
    { id: 'esp-3', scientificName: 'Quercus ilex', commonName: 'Chêne vert', genus: 'Quercus', group: 'Feuillu', seedingCoefficientKgPer1000Plants: 1.5, rawMaterialYield: 0.8, conservationDurationYears: 2 },
    { id: 'esp-4', scientificName: 'Argania spinosa', commonName: 'Arganier', genus: 'Argania', group: 'Feuillu', seedingCoefficientKgPer1000Plants: 2.0, rawMaterialYield: 0.15, conservationDurationYears: 3 },
    { id: 'esp-5', scientificName: 'Tetraclinis articulata', commonName: 'Thuya de Barbarie', genus: 'Tetraclinis', group: 'Conifère', seedingCoefficientKgPer1000Plants: 0.3, rawMaterialYield: 0.25, conservationDurationYears: 7 },
    { id: 'esp-6', scientificName: 'Pinus pinaster', commonName: 'Pin maritime', genus: 'Pinus', group: 'Conifère', seedingCoefficientKgPer1000Plants: 0.25, rawMaterialYield: 0.35, conservationDurationYears: 6 },
    { id: 'esp-7', scientificName: 'Juniperus thurifera', commonName: 'Genévrier thurifère', genus: 'Juniperus', group: 'Conifère', seedingCoefficientKgPer1000Plants: 0.6, rawMaterialYield: 0.2, conservationDurationYears: 8 },
  ],
  regions: [
    { id: 'reg-01', code: 'MA', name: 'Moyen Atlas' },
    { id: 'reg-02', code: 'HA', name: 'Haut Atlas' },
    { id: 'reg-03', code: 'SM', name: 'Souss-Massa' },
    { id: 'reg-04', code: 'RI', name: 'Rif' },
  ],
  provenances: [
    { id: 'prov-01', code: 'MA-CA-AZROU', name: 'Forêt d\'Azrou', localisation: 'Près d\'Azrou', regionId: 'reg-01', speciesId: 'esp-1' },
    { id: 'prov-02', code: 'HA-PH-MAR', name: 'Vallée de l\'Ourika', localisation: 'Sud de Marrakech', regionId: 'reg-02', speciesId: 'esp-2' },
    { id: 'prov-03', code: 'SM-AS-ESS', name: 'Région d\'Essaouira', localisation: 'Côte atlantique', regionId: 'reg-03', speciesId: 'esp-4' },
    { id: 'prov-04', code: 'MA-PP-IFR', name: 'Forêt Ifrane', localisation: 'Ifrane', regionId: 'reg-01', speciesId: 'esp-6' },
    { id: 'prov-05', code: 'HA-JT-IML', name: 'Imlil', localisation: 'Haut Atlas', regionId: 'reg-02', speciesId: 'esp-7' },
  ],
  srs: [
    { id: 'srs-01', name: 'SRS Azrou', dranef: 'Fès-Meknès', province: 'Ifrane' },
    { id: 'srs-02', name: 'SRS Sidi Amira', dranef: 'Marrakech-Safi', province: 'Essaouira' },
    { id: 'srs-03', name: 'SRS Chefchaouen', dranef: 'Tanger-Tétouan-Al Hoceïma', province: 'Chefchaouen' },
    { id: 'srs-04', name: 'SRS Marrakech', dranef: 'Marrakech-Safi', province: 'Marrakech' },
  ],
  seedStands: [
    { id: 'MA-CA-001', name: 'Peuplement Classé Cèdre Azrou', dranef: 'Fès-Meknès', speciesId: 'esp-1', regionId: 'reg-01' },
    { id: 'HA-PH-001', name: 'Peuplement Pin Haut Atlas', dranef: 'Marrakech-Safi', speciesId: 'esp-2', regionId: 'reg-02' },
    { id: 'RI-QI-001', name: 'Forêt de Chêne Rif', dranef: 'Tanger-Tétouan-Al Hoceïma', speciesId: 'esp-3', regionId: 'reg-04' },
  ],
  prestataires: [
    { id: 'prest-01', name: 'Global IT Services', address: 'Casablanca, Technopark', phone: '0522-001122' },
    { id: 'prest-02', name: 'BTP Maroc Construction', address: 'Rabat, Hay Riad', phone: '0537-334455' },
    { id: 'prest-03', name: 'Agri-Semences Sud', address: 'Agadir, Zone Industrielle', phone: '0528-445566' },
  ],
  lots: [
    { id: '23-CA-MA-001', numberOfBags: 10, quantityKg: 500, harvestYear: 2023, harvestDate: '2023-10-15', speciesId: 'esp-1', seedStandId: 'MA-CA-001', srsId: 'srs-01' },
    { id: 'A24-HA-PH-OUR-001', quantityKg: 150, harvestYear: 2024, harvestDate: '2024-01-20', speciesId: 'esp-2', srsId: 'srs-04', prestataireId: 'prest-01', provenanceId: 'prov-02' },
    { id: 'A23-SM-AS-ESS-001', quantityKg: 80, harvestYear: 2023, harvestDate: '2023-11-05', speciesId: 'esp-4', srsId: 'srs-02', prestataireId: 'prest-02', provenanceId: 'prov-03' },
    { id: '24-QI-RI-001', numberOfBags: 25, quantityKg: 1200, harvestYear: 2024, harvestDate: '2024-02-10', speciesId: 'esp-3', seedStandId: 'RI-QI-001', srsId: 'srs-03' },
    { id: '23-CA-MA-002', numberOfBags: 5, quantityKg: 250, harvestYear: 2023, harvestDate: '2023-10-25', speciesId: 'esp-1', seedStandId: 'MA-CA-001', srsId: 'srs-01' },
    { id: 'A24-MA-PP-IFR-001', quantityKg: 200, harvestYear: 2024, harvestDate: '2024-03-15', speciesId: 'esp-6', srsId: 'srs-01', prestataireId: 'prest-03', provenanceId: 'prov-04' },
    { id: 'A24-HA-JT-IML-001', quantityKg: 50, harvestYear: 2024, harvestDate: '2024-04-01', speciesId: 'esp-7', srsId: 'srs-04', prestataireId: 'prest-01', provenanceId: 'prov-05' },

  ],
  purchaseRecords: [
    { id: 'PREC-001', purchaseType: 'Bon de commande', purchaseOrderNumber: 'BC-2024-001', speciesId: 'esp-2', prestataireId: 'prest-01', entryDate: '2024-01-20', quantityKg: 150, srsId: 'srs-04', lotId: 'A24-HA-PH-OUR-001', provenanceId: 'prov-02' },
    { id: 'PREC-002', purchaseType: 'Marché', purchaseOrderNumber: 'M-2023-105', speciesId: 'esp-4', prestataireId: 'prest-02', entryDate: '2023-11-05', quantityKg: 80, srsId: 'srs-02', lotId: 'A23-SM-AS-ESS-001', provenanceId: 'prov-03' },
    { id: 'PREC-003', purchaseType: 'Marché', purchaseOrderNumber: 'M-2024-012', speciesId: 'esp-6', prestataireId: 'prest-03', entryDate: '2024-03-15', quantityKg: 200, srsId: 'srs-01', lotId: 'A24-MA-PP-IFR-001', provenanceId: 'prov-04' },
    { id: 'PREC-004', purchaseType: 'Bon de commande', purchaseOrderNumber: 'BC-2024-035', speciesId: 'esp-7', prestataireId: 'prest-01', entryDate: '2024-04-01', quantityKg: 50, srsId: 'srs-04', lotId: 'A24-HA-JT-IML-001', provenanceId: 'prov-05' },
  ],
  receptions: [
    { id: 'RECP-001', purchaseRecordId: 'PREC-001', receptionReportNumber: 'PV-REC-2024-01', receptionDate: '2024-01-22', quantityReceivedKg: 150 },
    { id: 'RECP-002', purchaseRecordId: 'PREC-002', receptionReportNumber: 'PV-REC-2023-58', receptionDate: '2023-11-08', quantityReceivedKg: 80 },
    { id: 'RECP-003', purchaseRecordId: 'PREC-003', receptionReportNumber: 'PV-REC-2024-15', receptionDate: '2024-03-18', quantityReceivedKg: 200 },
    { id: 'RECP-004', purchaseRecordId: 'PREC-004', receptionReportNumber: 'PV-REC-2024-21', receptionDate: '2024-04-03', quantityReceivedKg: 50 },
  ],
  stockItems: [
    { id: 'stock-01', lotId: '23-CA-MA-001', speciesId: 'esp-1', quantityKg: 140, entryDate: '2023-11-01', srsId: 'srs-01', status: 'Disponible' },
    { id: 'stock-02', lotId: 'A24-HA-PH-OUR-001', speciesId: 'esp-2', quantityKg: 150, entryDate: '2024-01-22', srsId: 'srs-04', status: 'Disponible' },
    { id: 'stock-03', lotId: 'A23-SM-AS-ESS-001', speciesId: 'esp-4', quantityKg: 50, entryDate: '2023-11-08', srsId: 'srs-02', status: 'Disponible' },
    { id: 'stock-04', lotId: '24-QI-RI-001', speciesId: 'esp-3', quantityKg: 900, entryDate: '2024-02-20', srsId: 'srs-03', status: 'Disponible' },
    { id: 'stock-05', lotId: '23-CA-MA-002', speciesId: 'esp-1', quantityKg: 70, entryDate: '2023-11-15', srsId: 'srs-01', status: 'Disponible' },
    { id: 'stock-06', lotId: 'A24-MA-PP-IFR-001', speciesId: 'esp-6', quantityKg: 200, entryDate: '2024-03-18', srsId: 'srs-01', status: 'Disponible' },
    { id: 'stock-07', lotId: 'A24-HA-JT-IML-001', speciesId: 'esp-7', quantityKg: 50, entryDate: '2024-04-03', srsId: 'srs-04', status: 'En attente' },
  ],
  distributions: [
    { id: 'dist-01', stockItemId: 'stock-01', quantityKg: 10, destination: 'Pépinière Ifrane', distributionDate: '2024-03-01' },
    { id: 'dist-02', stockItemId: 'stock-03', quantityKg: 30, destination: 'Entrepreneur: Agri-Semences Sud (Demande: sreq-03)', distributionDate: '2024-04-10', seedRequestItemId: 'sri-03' },
    { id: 'dist-03', stockItemId: 'stock-05', quantityKg: 25, destination: 'Entrepreneur: Maroc Forêt SARL (Demande: sreq-05)', distributionDate: '2024-06-05', seedRequestItemId: 'sri-05' },
  ],
  qualityChecks: [
    { id: 'qc-01', lotId: '23-CA-MA-001', date: '2023-11-10', germinationRate: 92, purity: 98, moistureContent: 8, thousandSeedWeight: 50 },
    { id: 'qc-02', lotId: 'A24-HA-PH-OUR-001', date: '2024-02-01', germinationRate: 85, purity: 95, moistureContent: 10, thousandSeedWeight: 20 },
    { id: 'qc-03', lotId: 'A23-SM-AS-ESS-001', date: '2023-11-20', germinationRate: 65, purity: 90, moistureContent: 12, thousandSeedWeight: 250 },
    { id: 'qc-04', lotId: '24-QI-RI-001', date: '2024-03-05', germinationRate: 88, purity: 99, moistureContent: 7, thousandSeedWeight: 80 },
    { id: 'qc-05', lotId: '23-CA-MA-002', date: '2023-11-12', germinationRate: 78, purity: 96, moistureContent: 9, thousandSeedWeight: 52 },
    { id: 'qc-06', lotId: 'A24-MA-PP-IFR-001', date: '2024-03-25', germinationRate: 91, purity: 97, moistureContent: 8, thousandSeedWeight: 22 },
    { id: 'qc-07', lotId: 'A24-HA-JT-IML-001', date: '2024-04-10', germinationRate: 82, purity: 94, moistureContent: 11, thousandSeedWeight: 120 },
  ],
  seedTreatments: [
    { id: 'treat-01', lotId: 'A23-SM-AS-ESS-001', treatmentType: 'Scarification mécanique', startDate: '2023-12-01', endDate: '2023-12-05', operator: 'A. Alaoui', status: 'Terminé' },
    { id: 'treat-02', lotId: '23-CA-MA-001', treatmentType: 'Stratification à froid', startDate: '2024-05-20', endDate: '2024-08-20', operator: 'F. Bennani', status: 'En cours' },
  ],
  seedRequests: [
    { id: 'sreq-01', dranef: 'Fès-Meknès', beneficiaryType: 'Entrepreneur', prestataireId: 'prest-01', supplyContract: 'Contrat-A/24', requestDate: '2024-05-10', status: 'Validé' },
    { id: 'sreq-02', dranef: 'Marrakech-Safi', beneficiaryType: 'Entrepreneur', prestataireId: 'prest-01', supplyContract: 'Contrat-B/24', requestDate: '2024-05-15', status: 'Validé' },
    { id: 'sreq-03', dranef: 'Marrakech-Safi', beneficiaryType: 'Entrepreneur', prestataireId: 'prest-02', supplyContract: 'Contrat-C/24', requestDate: '2024-04-01', status: 'Traité' },
    { id: 'sreq-04', dranef: 'Tanger-Tétouan-Al Hoceïma', beneficiaryType: 'CRF', requestPurpose: 'Programme de reboisement annuel', requestDate: '2024-05-20', status: 'Validé' },
    { id: 'sreq-05', dranef: 'Fès-Meknès', beneficiaryType: 'Entrepreneur', prestataireId: 'prest-03', supplyContract: 'Contrat-D/24', requestDate: '2024-05-25', status: 'Traité' },
    { id: 'sreq-06', dranef: 'Marrakech-Safi', beneficiaryType: 'Autre', beneficiaryName: 'Association Tamount', requestPurpose: 'Création d\'une forêt communautaire', requestDate: '2024-06-01', status: 'Nouveau' },
    { id: 'sreq-07', dranef: 'Fès-Meknès', beneficiaryType: 'Entrepreneur', prestataireId: 'prest-01', supplyContract: 'Contrat-E/24', requestDate: '2024-06-10', status: 'Validé' },

  ],
  seedRequestItems: [
      { id: 'sri-01', seedRequestId: 'sreq-01', speciesId: 'esp-1', quantityKg: 20, status: 'En attente', correspondingPlants: 40000},
      { id: 'sri-02', seedRequestId: 'sreq-02', speciesId: 'esp-2', quantityKg: 50, status: 'En attente', correspondingPlants: 250000},
      { id: 'sri-03', seedRequestId: 'sreq-03', speciesId: 'esp-4', quantityKg: 30, status: 'Traité', correspondingPlants: 15000},
      { id: 'sri-04', seedRequestId: 'sreq-04', speciesId: 'esp-3', quantityKg: 100, status: 'En attente'},
      { id: 'sri-05', seedRequestId: 'sreq-05', speciesId: 'esp-1', quantityKg: 25, status: 'Traité', correspondingPlants: 50000},
      { id: 'sri-06', seedRequestId: 'sreq-06', speciesId: 'esp-7', quantityKg: 15, status: 'En attente'},
      { id: 'sri-07', seedRequestId: 'sreq-07', speciesId: 'esp-6', quantityKg: 40, status: 'En attente', correspondingPlants: 160000},
      { id: 'sri-08', seedRequestId: 'sreq-07', speciesId: 'esp-2', quantityKg: 30, status: 'En attente', correspondingPlants: 150000},
  ],
  stationSeedNeeds: [
    { id: 'ssn-01', srsId: 'srs-01', speciesId: 'esp-1', requestedQuantityKg: 50, outgoingQuantity3YearsKg: 45, oldStockGerminationRate: 92, submissionDate: '2024-06-01' },
    { id: 'ssn-02', srsId: 'srs-02', speciesId: 'esp-4', requestedQuantityKg: 100, outgoingQuantity3YearsKg: 80, oldStockGerminationRate: 65, submissionDate: '2024-06-05' },
  ],
  evaluationPrograms: [
    { id: 'PE-2024-A1B2', speciesId: 'esp-1', srsId: 'srs-01', province: 'Ifrane', programmedDate: '2024-09-15', status: 'Planifié', seedStandId: 'MA-CA-001' },
    { id: 'PE-2024-C3D4', speciesId: 'esp-3', srsId: 'srs-03', province: 'Chefchaouen', programmedDate: '2024-04-10', realDate: '2024-04-12', status: 'Terminé', seedStandId: 'RI-QI-001' },
  ],
  fructificationEvaluations: [
    {
      id: 'FE-2024-001', programId: 'PE-2024-C3D4', evaluationDate: '2024-04-12', standName: 'Forêt de Chêne Rif', srsId: 'srs-03', speciesId: 'esp-3',
      participants: 'M. Tazi, L. Fassi', healthStatus: 'Bon', overallFructification: 4, fruitMaturity: 'En cours de maturation',
      treeEvaluations: [
        { id: 'tree-01', circumference: 120, height: 15, totalFructiferousBranches: 50, sampledBranches: 5, fruitsOnSampledBranches: 250, totalFruitsOnTree: 2500, fruitsOnGround: 3, fructificationIndex: 4 },
        { id: 'tree-02', circumference: 135, height: 16, totalFructiferousBranches: 60, sampledBranches: 6, fruitsOnSampledBranches: 360, totalFruitsOnTree: 3600, fruitsOnGround: 4, fructificationIndex: 5 },
      ]
    }
  ],
  treeEvaluations: [
      { id: 'tree-01', circumference: 120, height: 15, totalFructiferousBranches: 50, sampledBranches: 5, fruitsOnSampledBranches: 250, totalFruitsOnTree: 2500, fruitsOnGround: 3, fructificationIndex: 4, fructificationEvaluationId: 'FE-2024-001' },
      { id: 'tree-02', circumference: 135, height: 16, totalFructiferousBranches: 60, sampledBranches: 6, fruitsOnSampledBranches: 360, totalFruitsOnTree: 3600, fruitsOnGround: 4, fructificationIndex: 5, fructificationEvaluationId: 'FE-2024-001' },
  ],
  gisLayers: [
    { id: 'gis-1', name: 'Limites_Parc_Ifrane.shp', format: 'SHP', importDate: '2024-01-15', fileSize: 1250, geoJSON: {}, isVisible: false },
    { id: 'gis-2', name: 'Points_Source_Arganier.kml', format: 'KML', importDate: '2024-02-20', fileSize: 85, geoJSON: {}, isVisible: false },
  ],
  publicContracts: [
    { id: 'DOSSIER-2024-001', numeroMarche: 'MP-2024-001', objet: 'Acquisition de matériel informatique pour les service...', prestataireId: 'prest-01', montant: 1250000, statut: 'Payé', type: 'Marché', nature: 'Fournitures', dateCreation: '2024-01-10', montantContractuel: 1250000, dateDemarrage: '2024-02-01', dateFin: '2024-05-01' },
    { id: 'DOSSIER-2024-002', numeroMarche: 'BC-2024-045', objet: 'Travaux de rénovation du hall d\'accueil principal', prestataireId: 'prest-02', montant: 450000, statut: 'En Cours d\'Exécution', type: 'Bon de Commande', nature: 'Travaux', dateCreation: '2024-03-15', montantContractuel: 450000, dateDemarrage: '2024-04-01', dateFin: '2024-07-01' },
    { id: 'DOSSIER-2024-003', numeroMarche: 'MP-2024-003', objet: 'Développement d\'une nouvelle application de gesti...', prestataireId: 'prest-01', montant: 1800000, statut: 'Procédure Lancée', type: 'Marché', nature: 'Services', dateCreation: '2024-05-20', montantContractuel: 1800000, dateDemarrage: '2024-08-01', dateFin: '2025-02-01' },
  ],
  ordresService: [
    { id: 'os-1', contractId: 'DOSSIER-2024-001', dateOS: '2024-02-01', objet: 'Ordre de service de commencement des travaux' },
  ],
  receptionsMarche: [
    { id: 'rec-m-1', contractId: 'DOSSIER-2024-001', dateReception: '2024-04-25', description: 'Réception provisoire', montant: 1250000 },
  ],
  decomptes: [
    { id: 'dec-1', contractId: 'DOSSIER-2024-001', numeroDecompte: 'Décompte N°1', montant: 600000, statut: 'Payé', datePaiement: '2024-03-15' },
    { id: 'dec-2', contractId: 'DOSSIER-2024-001', numeroDecompte: 'Décompte final', montant: 650000, statut: 'Payé', datePaiement: '2024-05-10' },
  ],
};