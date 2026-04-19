/**
 * DoctorView — Create prescriptions and view patient records.
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet,
  SafeAreaView, Alert, ScrollView, ActivityIndicator, Platform, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';
import { patientAPI, prescriptionAPI } from '../services/api';

export default function DoctorView() {
  const [tab, setTab] = useState('prescribe');
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [form, setForm] = useState({
    patient_id: '', medication_name: '', dosage: '',
    frequency: '', instructions: '',
    start_date: new Date().toISOString().split('T')[0],
  });
  const [patientForm, setPatientForm] = useState({
    name: '', phone: '', date_of_birth: '', gender: 'Male', disease_details: ''
  });

  useEffect(() => { patientAPI.getAll().then(r => setPatients(r.data||[])).catch(()=>{}); }, []);

  const handleCreate = async () => {
    if (!form.patient_id||!form.medication_name||!form.dosage||!form.frequency) {
      Alert.alert('Validation','Fill all required fields.'); return;
    }
    setLoading(true);
    try {
      await prescriptionAPI.create({...form, patient_id: parseInt(form.patient_id)});
      Alert.alert('Created','AI generated the medication schedule.');
      setForm(f=>({...f, medication_name:'', dosage:'', frequency:'', instructions:''}));
    } catch(e) {
      const detail = e.response?.data?.detail || e.message || 'Failed to create prescription.';
      Alert.alert('Error', detail);
    } finally { setLoading(false); }
  };

  const handleCreatePatient = async () => {
    if (!patientForm.name||!patientForm.phone) {
      Alert.alert('Validation','Name and Phone are required.'); return;
    }
    setLoading(true);
    try {
      // Sanitize: convert empty strings to null so backend Optional fields don't fail validation
      const sanitized = {};
      for (const [key, value] of Object.entries(patientForm)) {
        sanitized[key] = (typeof value === 'string' && value.trim() === '') ? null : value;
      }
      const res = await patientAPI.create(sanitized);
      const newPatient = res.data;
      Alert.alert(
        'Patient Created!',
        `Name: ${newPatient.name}\nPatient ID: ${newPatient.id}\n\nGive this ID to the patient for login.`,
        [{ text: 'OK' }]
      );
      setPatientForm({name: '', phone: '', date_of_birth: '', gender: 'Male', disease_details: ''});
      setTab('patients');
      patientAPI.getAll().then(r=>setPatients(r.data||[]));
    } catch(e) {
      const detail = e.response?.data?.detail || e.message || 'Failed to create patient.';
      const isNetwork = !e.response;
      if (isNetwork) {
        Alert.alert('Connection Error', 'Cannot reach the server.\nCheck that the backend is running and the device is on the same WiFi network as the server.');
      } else {
        Alert.alert('Error', String(detail));
      }
    } finally { setLoading(false); }
  };

  const viewRecords = async (p) => {
    setSelectedPatient(p);
    try { const r = await prescriptionAPI.getByPatient(p.id); setPrescriptions(r.data||[]); } catch(e){}
  };

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Ionicons name="medical" size={28} color={COLORS.primary}/>
        <Text style={s.title}>Doctor Portal</Text>
      </View>
      <View style={s.tabRow}>
        {['prescribe','add_patient','patients'].map(t=>(
          <TouchableOpacity key={t} style={[s.tab, tab===t&&s.tabActive]} onPress={()=>{setTab(t);if(t==='patients')patientAPI.getAll().then(r=>setPatients(r.data||[]))}}>
            <Text style={[s.tabText, tab===t&&s.tabTextActive]}>{t==='prescribe'?'Prescribe':t==='add_patient'?'Add Patient':'Records'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {tab==='prescribe'?(
        <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1}}>
          <ScrollView contentContainerStyle={s.form}>
            <Text style={s.secTitle}>Create Prescription</Text>
            <Text style={s.secSub}>AI will auto-generate medication schedule</Text>
            {[['Patient ID *','person','patient_id','e.g., 1','numeric'],['Medication *','medkit','medication_name','e.g., Paracetamol 500mg'],['Dosage *','fitness','dosage','e.g., 500mg'],['Frequency *','repeat','frequency','e.g., 3 times daily'],['Instructions','document-text','instructions','e.g., Take after meals'],['Start Date','calendar','start_date','YYYY-MM-DD']].map(([label,icon,key,ph,kb])=>(
              <View key={key} style={s.inputGroup}>
                <Text style={s.label}>{label}</Text>
                <View style={s.inputWrap}>
                  <Ionicons name={icon} size={18} color={COLORS.textMuted} style={{marginRight:8}}/>
                  <TextInput style={s.input} placeholderTextColor={COLORS.textMuted} placeholder={ph} value={form[key]} onChangeText={v=>setForm(f=>({...f,[key]:v}))} keyboardType={kb||'default'}/>
                </View>
              </View>
            ))}
            <TouchableOpacity style={[s.btn,loading&&{backgroundColor:COLORS.textMuted}]} onPress={handleCreate} disabled={loading}>
              {loading?<ActivityIndicator color="#fff"/>:<><Ionicons name="sparkles" size={20} color="#fff"/><Text style={s.btnText}>Create & Generate Schedule</Text></>}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      ): tab === 'add_patient' ? (
        <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1}}>
          <ScrollView contentContainerStyle={s.form}>
            <Text style={s.secTitle}>Add New Patient</Text>
            <Text style={s.secSub}>Create a new patient record with demographics</Text>
            {[['Full Name *','person','name','e.g., John Doe','default'],['Phone *','call','phone','e.g., +123456789','phone-pad'],['DOB','calendar','date_of_birth','YYYY-MM-DD','default'],['Gender','male-female','gender','e.g., Male/Female','default'],['Disease Details','medical','disease_details','e.g., Hypertension, Type 2 Diabetes','default']].map(([label,icon,key,ph,kb])=>(
              <View key={key} style={s.inputGroup}>
                <Text style={s.label}>{label}</Text>
                <View style={s.inputWrap}>
                  <Ionicons name={icon} size={18} color={COLORS.textMuted} style={{marginRight:8}}/>
                  <TextInput style={s.input} placeholderTextColor={COLORS.textMuted} placeholder={ph} value={patientForm[key]} onChangeText={v=>setPatientForm(f=>({...f,[key]:v}))} keyboardType={kb||'default'}/>
                </View>
              </View>
            ))}
            <TouchableOpacity style={[s.btn,loading&&{backgroundColor:COLORS.textMuted}]} onPress={handleCreatePatient} disabled={loading}>
              {loading?<ActivityIndicator color="#fff"/>:<><Ionicons name="person-add" size={20} color="#fff"/><Text style={s.btnText}>Create Patient Record</Text></>}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        selectedPatient?(
          <View style={{flex:1}}>
            <TouchableOpacity style={s.back} onPress={()=>setSelectedPatient(null)}>
              <Ionicons name="arrow-back" size={20} color={COLORS.primaryLight}/><Text style={s.backText}>Back</Text>
            </TouchableOpacity>
            <Text style={s.pName}>{selectedPatient.name}</Text>
            {selectedPatient.disease_details && <Text style={{color: COLORS.danger, paddingHorizontal: SPACING.md, marginBottom: SPACING.sm}}>⚠️ Disease: {selectedPatient.disease_details}</Text>}
            <FlatList data={prescriptions} keyExtractor={i=>i.id.toString()} contentContainerStyle={s.list} renderItem={({item})=>(
              <View style={s.card}><Text style={s.cardTitle}>{item.medication_name}</Text><Text style={s.cardSub}>{item.dosage} — {item.frequency}</Text>{item.instructions&&<Text style={s.cardInstr}>{item.instructions}</Text>}</View>
            )} ListEmptyComponent={<Text style={s.empty}>No prescriptions</Text>}/>
          </View>
        ):(
          <FlatList data={patients} keyExtractor={i=>i.id.toString()} contentContainerStyle={s.list} renderItem={({item})=>(
            <TouchableOpacity style={s.pCard} onPress={()=>viewRecords(item)}>
              <View style={s.avatar}><Text style={s.avatarText}>{item.name?.charAt(0)?.toUpperCase()}</Text></View>
              <View style={{flex:1}}><Text style={s.pCardName}>{item.name}</Text><Text style={s.pCardMeta}>{item.phone}</Text></View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted}/>
            </TouchableOpacity>
          )} ListEmptyComponent={<Text style={s.empty}>No patients</Text>}/>
        )
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container:{flex:1,backgroundColor:COLORS.background},
  header:{flexDirection:'row',alignItems:'center',padding:SPACING.lg,paddingTop:SPACING.xl,gap:SPACING.sm},
  title:{fontSize:FONTS.xxl,fontWeight:'800',color:COLORS.textPrimary},
  tabRow:{flexDirection:'row',paddingHorizontal:SPACING.md,marginBottom:SPACING.md,gap:SPACING.sm},
  tab:{flex:1,alignItems:'center',paddingVertical:10,borderRadius:12,backgroundColor:COLORS.surface},
  tabActive:{backgroundColor:COLORS.primary},
  tabText:{fontSize:FONTS.sm,color:COLORS.textMuted,fontWeight:'600'},
  tabTextActive:{color:'#fff'},
  form:{padding:SPACING.lg,paddingBottom:100},
  secTitle:{fontSize:FONTS.xl,fontWeight:'800',color:COLORS.textPrimary},
  secSub:{fontSize:FONTS.sm,color:COLORS.textSecondary,marginTop:4,marginBottom:SPACING.lg},
  inputGroup:{marginBottom:SPACING.md},
  label:{fontSize:FONTS.sm,color:COLORS.textSecondary,fontWeight:'600',marginBottom:6},
  inputWrap:{flexDirection:'row',alignItems:'center',backgroundColor:COLORS.surface,borderRadius:12,borderWidth:1,borderColor:COLORS.border,paddingHorizontal:SPACING.md},
  input:{flex:1,color:COLORS.textPrimary,fontSize:FONTS.md,paddingVertical:14},
  btn:{flexDirection:'row',alignItems:'center',justifyContent:'center',backgroundColor:COLORS.primary,borderRadius:14,paddingVertical:16,marginTop:SPACING.lg,gap:SPACING.sm},
  btnText:{color:'#fff',fontSize:FONTS.lg,fontWeight:'700'},
  list:{paddingHorizontal:SPACING.md,paddingBottom:100},
  pCard:{flexDirection:'row',alignItems:'center',backgroundColor:COLORS.surface,borderRadius:14,padding:SPACING.md,marginBottom:SPACING.sm,borderWidth:1,borderColor:COLORS.border},
  avatar:{width:44,height:44,borderRadius:22,backgroundColor:COLORS.primary+'33',alignItems:'center',justifyContent:'center',marginRight:SPACING.md},
  avatarText:{fontSize:FONTS.lg,fontWeight:'800',color:COLORS.primaryLight},
  pCardName:{fontSize:FONTS.md,fontWeight:'700',color:COLORS.textPrimary},
  pCardMeta:{fontSize:FONTS.sm,color:COLORS.textSecondary,marginTop:2},
  back:{flexDirection:'row',alignItems:'center',padding:SPACING.md,gap:6},
  backText:{fontSize:FONTS.md,color:COLORS.primaryLight,fontWeight:'600'},
  pName:{fontSize:FONTS.xxl,fontWeight:'800',color:COLORS.textPrimary,paddingHorizontal:SPACING.md,marginBottom:SPACING.md},
  card:{backgroundColor:COLORS.surface,borderRadius:14,padding:SPACING.md,marginBottom:SPACING.sm,borderWidth:1,borderColor:COLORS.border},
  cardTitle:{fontSize:FONTS.md,fontWeight:'700',color:COLORS.textPrimary},
  cardSub:{fontSize:FONTS.sm,color:COLORS.primaryLight,marginTop:4},
  cardInstr:{fontSize:FONTS.sm,color:COLORS.textSecondary,marginTop:4,fontStyle:'italic'},
  empty:{fontSize:FONTS.md,color:COLORS.textMuted,textAlign:'center',marginTop:60},
});
