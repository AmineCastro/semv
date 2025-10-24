import type { MockData, FructificationEvaluation } from '../types';
import { initialMockData } from './mockData';

// ====================================================================
// ✅ Mock Data Service
// ====================================================================
// This service simulates a backend by operating on an in-memory data store.
// It allows for full CRUD functionality without a real database connection.
// To reconnect to a database (like Supabase), replace the functions below
// with the appropriate API calls.

// 1. IN-MEMORY DATA STORE INITIALIZATION
// We create a deep copy of the initial mock data to prevent modification
// of the original constant. This acts as our "database".
let mockDataStore: MockData = JSON.parse(JSON.stringify(initialMockData));

// Helper to map frontend type keys to our data store keys.
// In this case, they are identical.
export const tableMap = {
    species: 'species',
    regions: 'regions',
    provenances: 'provenances',
    srs: 'srs',
    seedStands: 'seedStands',
    lots: 'lots',
    seedTreatments: 'seedTreatments',
    qualityChecks: 'qualityChecks',
    stockItems: 'stockItems',
    fructificationEvaluations: 'fructificationEvaluations',
    treeEvaluations: 'treeEvaluations',
    seedRequests: 'seedRequests',
    seedRequestItems: 'seedRequestItems',
    evaluationPrograms: 'evaluationPrograms',
    prestataires: 'prestataires',
    distributions: 'distributions',
    purchaseRecords: 'purchaseRecords',
    receptions: 'receptions',
    stationSeedNeeds: 'stationSeedNeeds',
    gisLayers: 'gisLayers',
    // FIX: Add missing table names to allow CRUD operations from components like Purchases.
    publicContracts: 'publicContracts',
    ordresService: 'ordresService',
    receptionsMarche: 'receptionsMarche',
    decomptes: 'decomptes',
};
type TableName = keyof typeof tableMap;

// 2. DATA FETCHING
export const fetchAllData = async (): Promise<MockData> => {
    console.log("Fetching all data from mock store...");
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 200));
    // Return a deep copy to prevent direct mutation of the store from components
    // and to simulate fetching fresh data.
    return JSON.parse(JSON.stringify(mockDataStore));
};

// 3. GENERIC CRUD OPERATIONS

export const addItem = async (tableName: TableName, item: any): Promise<any> => {
    console.log(`Adding item to ${tableName}:`, item);
    await new Promise(resolve => setTimeout(resolve, 100));

    // Handle nested data for fructification evaluations
    if (tableName === 'fructificationEvaluations' && (item.treeEvaluations || item.tree_evaluations)) {
        // This is a special case to handle the one-to-many relationship
        // in our flat mock data structure.
        const treeEvaluations = item.tree_evaluations || item.treeEvaluations;
        const newEvalId = item.id || `feval-${Date.now()}`;
        item.id = newEvalId;
        
        // Remove nested array from the main item before adding it.
        delete item.treeEvaluations;
        delete item.tree_evaluations;

        // Add the main evaluation record.
        (mockDataStore[tableMap[tableName]] as any[]).push(item);
        
        // Add each tree evaluation with a link to the parent.
        if (Array.isArray(treeEvaluations)) {
            const treesToAdd = treeEvaluations.map((tree: any) => ({
                ...tree,
                id: tree.id || `tree-${Date.now()}-${Math.random()}`,
                fructificationEvaluationId: newEvalId, // Link to parent
            }));
            (mockDataStore.treeEvaluations as any[]).push(...treesToAdd);
        }
        return item;
    }

    if (!mockDataStore[tableMap[tableName]]) {
        throw new Error(`Table "${tableName}" does not exist in mock data store.`);
    }
    
    // Generate an ID if one doesn't exist
    if (!item.id) {
        item.id = `${tableName}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    (mockDataStore[tableMap[tableName]] as any[]).push(item);
    return item;
};

export const addItems = async (tableName: TableName, items: any[]): Promise<any[]> => {
    console.log(`Adding ${items.length} items to ${tableName}`);
    await new Promise(resolve => setTimeout(resolve, 100));
    
    if (!mockDataStore[tableMap[tableName]]) {
        throw new Error(`Table "${tableName}" does not exist in mock data store.`);
    }

    const itemsWithIds = items.map(item => item.id ? item : { ...item, id: `${tableName}-${Date.now()}-${Math.random().toString(16).slice(2)}` });

    (mockDataStore[tableMap[tableName]] as any[]).push(...itemsWithIds);
    return itemsWithIds;
};


export const updateItem = async (tableName: TableName, id: string, updates: any): Promise<any> => {
    console.log(`Updating item ${id} in ${tableName} with:`, updates);
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const table = mockDataStore[tableMap[tableName]] as any[];
    const itemIndex = table.findIndex(item => item.id === id);

    if (itemIndex === -1) {
        throw new Error(`Item with id ${id} not found in ${tableName}`);
    }

    const updatedItem = { ...table[itemIndex], ...updates };
    table[itemIndex] = updatedItem;
    return updatedItem;
};

export const deleteItem = async (tableName: TableName, id: string): Promise<void> => {
    console.log(`Deleting item ${id} from ${tableName}`);
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const table = mockDataStore[tableMap[tableName]] as any[];
    const initialLength = table.length;
    mockDataStore[tableMap[tableName]] = table.filter(item => item.id !== id) as any;

    if (mockDataStore[tableMap[tableName]].length === initialLength) {
         console.warn(`Item with id ${id} not found in ${tableName}`);
    }
};

export const deleteItems = async (tableName: TableName, ids: string[]): Promise<void> => {
    console.log(`Deleting ${ids.length} items from ${tableName}`);
    await new Promise(resolve => setTimeout(resolve, 100));

    const idSet = new Set(ids);
    const table = mockDataStore[tableMap[tableName]] as any[];
    mockDataStore[tableMap[tableName]] = table.filter(item => !idSet.has(item.id)) as any;
};

// ====================================================================
// ✅ Gemini API Service (Mock)
// ====================================================================

// This is a placeholder for actual Gemini API calls. It returns a static
// response to simulate AI-driven insights.
export const getAIInsights = async (summary: any): Promise<string> => {
  await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate API latency

  // A more sophisticated mock could generate different text based on the summary.
  const { totalStockKg, deficits } = summary;
  
  let insights = "**Analyse Générale** : Votre stock total est de " + totalStockKg.toFixed(2) + " kg. La gestion semble globalement stable.\n\n";

  if (deficits.length > 0) {
      insights += "**Points d'Attention** : Un déficit est notable pour l'espèce **" + deficits[0].speciesName + "**. Il est conseillé de planifier une récolte ou un achat pour cette espèce afin de couvrir les demandes futures.\n\n";
  } else {
      insights += "**Couverture des Besoins** : Actuellement, il n'y a pas de déficits majeurs. Continuez à surveiller les demandes pour anticiper les besoins.\n\n";
  }
  
  insights += "**Recommandation** : Envisagez de lancer un programme d'évaluation de la fructification pour les espèces en déficit afin d'identifier de nouvelles sources de semences.";

  return insights;
};
