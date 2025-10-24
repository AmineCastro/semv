




export type Role = 'Central SSP' | 'SRS Azrou' | 'SRS Chefchaouen' | 'SRS Sidi Amira' | 'SRS Marrakech' | null;

export type Page = 'dashboard' 
  | 'seed-requests' 
  | 'evaluation-program' 
  | 'station-needs'
  | 'harvest-and-lots' 
  | 'seed-treatment'
  | 'quality-control' 
  | 'stock-entries'
  | 'stock-exits'
  | 'stock-update'
  | 'stock-movements'
  | 'stock-status'
  | 'purchases-management'
  | 'implementation-tracking'
  | 'reporting'
  | 'species-management'
  | 'region-management'
  | 'provenance-management'
  | 'provider-management'
  | 'srs-management'
  | 'seed-stand-management'
  | 'gis-management';

export interface SeedRequest {
    id: string;
    dranef: string;
    beneficiaryType: 'CRF' | 'Autre' | 'Entrepreneur';
    beneficiaryName?: string; // For 'Autre'
    prestataireId?: string; // For 'Entrepreneur', linking to Prestataire table
    supplyContract?: string; // For 'Entrepreneur'
    requestPurpose?: string; // For 'CRF' and 'Autre'
    requestDate: string;
    status: 'Nouveau' | 'Validé' | 'Traité';
    requestAttachment?: string;
}

export interface SeedRequestItem {
    id: string;
    seedRequestId: string;
    speciesId: string;
    quantityKg: number;
    correspondingPlants?: number;
    status: 'En attente' | 'Traité';
}

export interface EvaluationProgram {
    id: string;
    speciesId: string;
    srsId: string;
    province: string;
    programmedDate: string;
    realDate?: string;
    status: 'Planifié' | 'En Cours' | 'Terminé';
    seedStandId?: string;
}

export interface Species {
  id: string;
  scientificName: string;
  commonName: string;
  genus: string;
  group: string;
  seedingCoefficientKgPer1000Plants?: number;
  rawMaterialYield?: number; // Ratio of pure seed weight from raw harvest weight
  conservationDurationYears?: number;
}

export interface Region {
    id: string;
    code: string;
    name: string;
}

export interface Provenance {
  id: string;
  code: string;
  name: string;
  localisation: string;
  regionId: string;
  speciesId: string;
}

export interface Prestataire {
    id: string;
    name: string;
    address: string;
    phone: string;
}

export interface Srs {
    id: string;
    name: string;
    dranef: string;
    province: string;
}

export interface SeedStand {
    id: string; // N peup_VF
    name: string;
    dranef: string;
    speciesId: string;
    regionId: string;
}

export interface Lot {
  id: string;
  numberOfBags?: number;
  // For Harvests: Raw material weight (Poids Brut). For Purchases: Seed weight.
  quantityKg: number; 
  harvestYear: number;
  harvestDate: string;
  speciesId: string;
  provenanceId?: string; // For purchases
  seedStandId?: string; // For harvests
  srsId: string;
  prestataireId?: string; // For purchases
}

export interface SeedTreatment {
  id: string;
  lotId: string;
  treatmentType: 'Stratification à froid' | 'Scarification mécanique' | 'Trempage' | 'Traitement fongicide';
  startDate: string;
  endDate: string;
  operator: string;
  status: 'Planifié' | 'En cours' | 'Terminé';
  observations?: string;
}

export interface QualityCheck {
  id: string;
  lotId: string;
  date: string;
  germinationRate?: number;
  purity?: number;
  moistureContent?: number;
  thousandSeedWeight?: number;
}

export interface StockItem {
  id: string;
  lotId: string;
  speciesId: string;
  quantityKg: number; // This is the NET weight.
  entryDate: string;
  srsId: string;
  status: 'En attente' | 'Disponible';
}

export interface TreeEvaluation {
    id: string; // For react key
    x?: number;
    y?: number;
    circumference?: number;
    height?: number;
    totalFructiferousBranches?: number;
    sampledBranches?: number;
    fruitsOnSampledBranches?: number;
    totalFruitsOnTree?: number; // Calculated
    fruitsOnGround: 1 | 2 | 3 | 4 | 5;
    fructificationIndex: 1 | 2 | 3 | 4 | 5;
    // FIX: Add fructificationEvaluationId to support the flat data structure in the mock API service.
    fructificationEvaluationId?: string;
}

export interface FructificationEvaluation {
    id: string;
    evaluationDate: string;
    standName: string;
    srsId: string;
    programId: string;
    
    participants: string;
    locationX?: number;
    locationY?: number;
    longitude?: string;
    latitude?: string;
    
    speciesId: string;
    age?: number;
    density?: number;
    regenerationRate?: 'Faible' | 'Moyen' | 'Elevée';
    healthStatus?: string;
    
    samplingMethod?: 'Par branches fructifères' | 'Par classes de diamètre de branches';
    sampleSize?: number;
    
    treeEvaluations: TreeEvaluation[];
    
    overallFructification?: 1 | 2 | 3 | 4 | 5;
    fruitMaturity?: 'Immatures' | 'En cours de maturation' | 'Mûrs' | 'En cours de décomposition';
    observations?: string;
}


export interface Distribution {
    id: string;
    stockItemId: string;
    quantityKg: number;
    destination: string;
    distributionDate: string;
    seedRequestItemId?: string; // Link distribution to the specific request item
}

export interface PurchaseRecord {
  id: string;
  purchaseType: 'Bon de commande' | 'Marché';
  purchaseOrderNumber: string;
  speciesId: string;
  prestataireId: string;
  entryDate: string;
  quantityKg: number;
  srsId: string;
  lotId: string; // The corresponding lot that was created for this purchase
  provenanceId?: string;
}

export interface Reception {
    id: string;
    purchaseRecordId: string;
    receptionReportNumber: string;
    receptionDate: string;
    quantityReceivedKg: number; // Net weight
    quantityReceivedGrossKg?: number;
    numberOfBags?: number;
    fileName?: string;
}

export interface StationSeedNeed {
  id: string;
  srsId: string;
  speciesId: string;
  requestedQuantityKg: number;
  outgoingQuantity3YearsKg: number;
  oldStockGerminationRate: number;
  submissionDate: string;
}


export interface GisLayer {
    id: string;
    name: string;
    format: 'SHP' | 'KMZ' | 'KML' | 'GeoJSON';
    importDate: string;
    fileSize: number; // in KB
    geoJSON: any; // Could use a more specific type from @types/geojson
    isVisible: boolean;
}

export type ContractStatus = 'Procédure Lancée' | 'En Cours d\'Exécution' | 'Payé' | 'Annulé';

export interface PublicContract {
    id: string; // Réf. Interne
    numeroMarche: string;
    objet: string;
    prestataireId?: string;
    montant: number;
    statut: ContractStatus;
    type: string;
    nature: string;
    dateCreation: string;
    modePassation?: string;
    refDocumentaire?: string;
    dateLancement?: string;
    dateLimiteOffres?: string;
    montantContractuel?: number;
    dateAttribution?: string;
    dateNotification?: string;
    dateDemarrage?: string;
    dateFin?: string;
    periodeGarantie?: number;
}

export interface OrdreService {
    id: string;
    contractId: string;
    dateOS: string;
    objet: string;
}

export interface ReceptionMarche {
    id: string;
    contractId: string;
    dateReception: string;
    description: string;
    montant: number;
}

export interface Decompte {
    id:string;
    contractId: string;
    numeroDecompte: string;
    montant: number;
    datePaiement?: string;
    statut: 'En attente' | 'Payé';
}


export interface MockData {
    species: Species[];
    regions: Region[];
    provenances: Provenance[];
    srs: Srs[];
    seedStands: SeedStand[];
    lots: Lot[];
    seedTreatments: SeedTreatment[];
    qualityChecks: QualityCheck[];
    stockItems: StockItem[];
    fructificationEvaluations: FructificationEvaluation[];
    // FIX: Add treeEvaluations to MockData to match the flat data structure used by the mock API service.
    treeEvaluations: TreeEvaluation[];
    seedRequests: SeedRequest[];
    seedRequestItems: SeedRequestItem[];
    evaluationPrograms: EvaluationProgram[];
    prestataires: Prestataire[];
    distributions: Distribution[];
    purchaseRecords: PurchaseRecord[];
    receptions: Reception[];
    stationSeedNeeds: StationSeedNeed[];
    gisLayers: GisLayer[];
    publicContracts: PublicContract[];
    ordresService: OrdreService[];
    receptionsMarche: ReceptionMarche[];
    decomptes: Decompte[];
}

export interface NotificationType {
  message: string;
  type: 'success' | 'error' | 'info';
}