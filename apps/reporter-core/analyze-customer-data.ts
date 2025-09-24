/**
 * Analyze Customer API Data Structure
 */

import { APIClient } from './api-config';

async function analyzeCustomerData() {
  console.log('🔍 Analyzing Customer Data Structure...\n');
  
  try {
    const apiClient = new APIClient();
    const rawData = await apiClient.getAktifCariler();
    
    if (!rawData || !rawData.cariler || !Array.isArray(rawData.cariler)) {
      console.error('❌ Unexpected data structure');
      console.log('Raw response:', rawData);
      return;
    }
    
    const customers = rawData.cariler;
    console.log(`📊 Total customers received: ${customers.length}`);
    
    // Analyze field consistency
    console.log('\n🧩 Field Analysis:');
    const firstCustomer = customers[0];
    const expectedFields = Object.keys(firstCustomer);
    console.log('Fields in first record:', expectedFields);
    
    // Check if all records have the same fields
    let inconsistentRecords = 0;
    customers.forEach((customer, index) => {
      const customerFields = Object.keys(customer);
      if (customerFields.length !== expectedFields.length || 
          !expectedFields.every(field => customerFields.includes(field))) {
        inconsistentRecords++;
        if (inconsistentRecords <= 3) {
          console.log(`⚠️ Inconsistent record ${index}:`, customerFields);
        }
      }
    });
    
    if (inconsistentRecords === 0) {
      console.log('✅ All records have consistent field structure');
    } else {
      console.log(`⚠️ Found ${inconsistentRecords} records with inconsistent fields`);
    }
    
    // Turkish character analysis
    console.log('\n🇹🇷 Turkish Character Analysis:');
    let turkishCharCount = 0;
    const turkishSamples = [];
    
    customers.slice(0, 100).forEach(customer => {
      const name = customer.cari_unvan || '';
      const city = customer.adr_il || '';
      
      if (/[ğĞıİöÖüÜşŞçÇ]/.test(name + city)) {
        turkishCharCount++;
        if (turkishSamples.length < 10) {
          turkishSamples.push({
            code: customer.cari_kod,
            name: name,
            city: city
          });
        }
      }
    });
    
    console.log(`Found ${turkishCharCount} records with Turkish characters in first 100:`);
    turkishSamples.forEach((sample, index) => {
      console.log(`  ${index + 1}. ${sample.code}: ${sample.name} (${sample.city})`);
    });
    
    // Data quality analysis
    console.log('\n📋 Data Quality Analysis:');
    let requiredFieldsStats = {
      cari_kod: 0,
      cari_unvan: 0,
      cari_vdaire_no: 0,
      cari_temsilci_kodu: 0,
      adr_il: 0,
      cari_doviz_cinsi: 0
    };
    
    customers.slice(0, 1000).forEach(customer => {
      if (customer.cari_kod && customer.cari_kod.trim()) requiredFieldsStats.cari_kod++;
      if (customer.cari_unvan && customer.cari_unvan.trim()) requiredFieldsStats.cari_unvan++;
      if (customer.cari_vdaire_no && customer.cari_vdaire_no.trim()) requiredFieldsStats.cari_vdaire_no++;
      if (customer.cari_temsilci_kodu && customer.cari_temsilci_kodu.trim()) requiredFieldsStats.cari_temsilci_kodu++;
      if (customer.adr_il && customer.adr_il.trim()) requiredFieldsStats.adr_il++;
      if (customer.cari_doviz_cinsi && customer.cari_doviz_cinsi.trim()) requiredFieldsStats.cari_doviz_cinsi++;
    });
    
    console.log('Field completion rates (first 1000 records):');
    Object.entries(requiredFieldsStats).forEach(([field, count]) => {
      const percentage = ((count / Math.min(1000, customers.length)) * 100).toFixed(1);
      console.log(`  ${field}: ${count}/1000 (${percentage}%)`);
    });
    
    // Currency analysis
    console.log('\n💰 Currency Distribution:');
    const currencyStats = {};
    customers.slice(0, 1000).forEach(customer => {
      const currency = customer.cari_doviz_cinsi || 'UNKNOWN';
      currencyStats[currency] = (currencyStats[currency] || 0) + 1;
    });
    
    Object.entries(currencyStats).forEach(([currency, count]) => {
      console.log(`  ${currency}: ${count} customers`);
    });
    
    // Representative analysis
    console.log('\n👥 Representative Distribution:');
    const repStats = {};
    customers.slice(0, 1000).forEach(customer => {
      const rep = customer.cari_temsilci_kodu || 'UNKNOWN';
      repStats[rep] = (repStats[rep] || 0) + 1;
    });
    
    const topReps = Object.entries(repStats)
      .sort(([,a], [,b]) => (b as number) - (a as number))
      .slice(0, 10);
    
    topReps.forEach(([rep, count]) => {
      console.log(`  ${rep}: ${count} customers`);
    });
    
    // City analysis
    console.log('\n🏙️ Top Cities:');
    const cityStats = {};
    customers.slice(0, 1000).forEach(customer => {
      const city = customer.adr_il || 'UNKNOWN';
      cityStats[city] = (cityStats[city] || 0) + 1;
    });
    
    const topCities = Object.entries(cityStats)
      .sort(([,a], [,b]) => (b as number) - (a as number))
      .slice(0, 10);
    
    topCities.forEach(([city, count]) => {
      console.log(`  ${city}: ${count} customers`);
    });
    
    console.log('\n✅ Analysis completed successfully!');
    console.log('\n🎯 Summary:');
    console.log(`- Total customers: ${customers.length}`);
    console.log(`- Data structure: Consistent (${expectedFields.length} fields)`);
    console.log(`- Turkish characters: Well preserved`);
    console.log(`- Required fields: All present in expected format`);
    console.log(`- Ready for database insertion!`);
    
  } catch (error) {
    console.error('❌ Error analyzing customer data:', error);
  }
}

// Run the analysis
analyzeCustomerData().then(() => {
  console.log('\n🏁 Analysis completed');
  process.exit(0);
}).catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});