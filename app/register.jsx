import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Modal,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { register } from '../services/authService';

// ---- Option data -----------------------------------------------------

const AGE_OPTIONS = Array.from({ length: 56 }, (_, i) => String(i + 15)); // 15 - 70

const DEGREE_OPTIONS = [
  'Below 10th',
  '10th / SSLC',
  '12th / HSC',
  'Diploma',
  'B.A.',
  'B.Sc.',
  'B.Com.',
  'B.E. / B.Tech.',
  'B.B.A.',
  'M.A.',
  'M.Sc.',
  'M.Com.',
  'M.E. / M.Tech.',
  'M.B.A.',
  'LLB',
  'MBBS',
  'Other',
];

const STUDY_DURATION_OPTIONS =[
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  '2019',
  '2018',
  '2017',
  'Before 2017'
]

const EXAM_OPTIONS = [
  'TNPSC Group I',
  'TNPSC Group II',
  'TNPSC Group IIA',
  'TNPSC Group IV',
  'TNPSC VAO',
  'TNPSC Combined Engineering Services (CES)',
  'TNPSC Assistant Agricultural Officer (AAO)',
  'TNPSC Assistant Horticultural Officer (AHO)',
  'TNPSC Forest Apprentice',
  'TNPSC Forest Guard',
  'TNPSC Jailor',
  'TNPSC Fisheries Inspector',
  'TNPSC Assistant Conservator of Forests (ACF)',
  'TNPSC Civil Judge',
  'TNPSC Assistant Public Prosecutor',
  'TNUSRB SI',
  'TNUSRB Police Constable',
  'TRB Teacher Recruitment',
  'TNTET',
  'SSC (CGL / CHSL / MTS)',
  'UPSC (Civil Services)',
  'RRB (Railways)',
  'IBPS (Bank PO / Clerk)',
  'SBI (Bank PO / Clerk)',
  'RBI Grade B',
  'State Police / SI',
  'TET',
  'NDA / CDS',
  'Other State PSC',
  'NEET',
  'JEE',
  'GATE',
  'CAT',
  'Other',
];

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

// ---- Text input field --------------------------------------------------

function Field({ label, value, onChangeText, error, icon, secure, toggleSecure, isSecureVisible, helperText, ...inputProps }) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.fieldWrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.inputRowFocused, error && styles.inputRowError]}>
        {icon ? (
          <Ionicons name={icon} size={18} color={error ? '#DC2626' : focused ? '#2563EB' : '#9CA3AF'} style={styles.inputIcon} />
        ) : null}
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor="#9CA3AF"
          secureTextEntry={secure && !isSecureVisible}
          {...inputProps}
        />
        {secure ? (
          <Pressable onPress={toggleSecure} hitSlop={10} style={styles.secureToggle}>
            <Ionicons name={isSecureVisible ? 'eye-off-outline' : 'eye-outline'} size={18} color="#9CA3AF" />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : helperText ? <Text style={styles.helperText}>{helperText}</Text> : null}
    </View>
  );
}

// ---- Picker modal (shared by single & multi select) --------------------

function PickerModal({ visible, title, options, selected, multi, onClose, onSelect, onDone }) {
  const isChecked = (option) => (multi ? selected.includes(option) : selected === option);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{title}</Text>
          {multi ? (
            <TouchableOpacity onPress={onDone}>
              <Text style={styles.modalDone}>Done</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color="#6B7280" />
            </TouchableOpacity>
          )}
        </View>
        <FlatList
          data={options}
          keyExtractor={(item) => item}
          style={{ maxHeight: 420 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.optionRow} onPress={() => onSelect(item)} activeOpacity={0.6}>
              <Text style={styles.optionText}>{item}</Text>
              {isChecked(item) ? <Ionicons name="checkmark-circle" size={20} color="#2563EB" /> : <View style={styles.optionEmptyCircle} />}
            </TouchableOpacity>
          )}
        />
      </View>
    </Modal>
  );
}

// ---- Single-select field -------------------------------------------------

function SelectField({ label, icon, placeholder, value, options, onChange, error, helperText }) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.fieldWrapper}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[styles.inputRow, error && styles.inputRowError]}
        activeOpacity={0.7}
        onPress={() => setVisible(true)}
      >
        {icon ? <Ionicons name={icon} size={18} color={error ? '#DC2626' : '#9CA3AF'} style={styles.inputIcon} /> : null}
        <Text style={[styles.selectText, !value && styles.selectPlaceholder]}>{value || placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : helperText ? <Text style={styles.helperText}>{helperText}</Text> : null}

      <PickerModal
        visible={visible}
        title={label}
        options={options}
        selected={value}
        multi={false}
        onClose={() => setVisible(false)}
        onSelect={(item) => {
          onChange(item);
          setVisible(false);
        }}
      />
    </View>
  );
}

// ---- Multi-select field (chips) ------------------------------------------

function MultiSelectField({ label, icon, placeholder, values, options, onChange, helperText }) {
  const [visible, setVisible] = useState(false);

  const toggle = (item) => {
    if (values.includes(item)) {
      onChange(values.filter((v) => v !== item));
    } else {
      onChange([...values, item]);
    }
  };

  const remove = (item) => onChange(values.filter((v) => v !== item));

  return (
    <View style={styles.fieldWrapper}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.inputRow} activeOpacity={0.7} onPress={() => setVisible(true)}>
        {icon ? <Ionicons name={icon} size={18} color="#9CA3AF" style={styles.inputIcon} /> : null}
        <Text style={[styles.selectText, values.length === 0 && styles.selectPlaceholder]}>
          {values.length > 0 ? `${values.length} selected` : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
      </TouchableOpacity>

      {values.length > 0 ? (
        <View style={styles.chipWrap}>
          {values.map((item) => (
            <View key={item} style={styles.chip}>
              <Text style={styles.chipText}>{item}</Text>
              <Pressable onPress={() => remove(item)} hitSlop={8}>
                <Ionicons name="close" size={14} color="#2563EB" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}

      <PickerModal
        visible={visible}
        title={label}
        options={options}
        selected={values}
        multi
        onClose={() => setVisible(false)}
        onSelect={toggle}
        onDone={() => setVisible(false)}
      />
    </View>
  );
}

// ---- Screen ---------------------------------------------------------------

export default function RegisterScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [touched, setTouched] = useState({});
  const [form, setForm] = useState({
    username: '',
    password: '',
    email: '',
    name: '',
    age: '',
    degree: '',
    degreeOther: '',
    studyDuration: '',
    preparationExamples: [],
    preparationOther: '',
  });

  const onChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const markTouched = (key) => setTouched((prev) => ({ ...prev, [key]: true }));

  const errors = useMemo(() => {
    const e = {};
    if (!form.username.trim()) e.username = 'Username is required.';
    if (!form.password) {
      e.password = 'Password is required.';
    } else if (form.password.length < 6) {
      e.password = 'Use at least 6 characters.';
    }
    if (!form.email.trim()) {
      e.email = 'Email is required.';
    } else if (!isValidEmail(form.email)) {
      e.email = 'Enter a valid email address.';
    }
    return e;
  }, [form]);

  const isFormValid = Object.keys(errors).length === 0;

  const handleRegister = async () => {
    setTouched({ username: true, password: true, email: true });
    setSubmitError('');
    if (!isFormValid) return;

    try {
      setLoading(true);

      const examList = form.preparationExamples
        .map((item) => (item === 'Other' ? form.preparationOther.trim() : item))
        .filter(Boolean);

      const payload = {
        username: form.username.trim(),
        password: form.password,
        email: form.email.trim(),
        name: form.name.trim(),
        age: form.age ? Number(form.age) : null,
        degree: form.degree === 'Other' ? form.degreeOther.trim() : form.degree,
        studyDuration: form.studyDuration,
        preparationExamples: examList,
      };

      const response = await register(payload);
      router.replace({
        pathname: '/screens',
        params: { welcomeMessage: response.message || 'Account created successfully.' },
      });
    } catch (error) {
      setSubmitError(error.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.logoCircle}>
            <Ionicons name="school-outline" size={28} color="#2563EB" />
          </View>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Join and start tracking your preparation journey.</Text>

          <Text style={styles.sectionTitle}>Account</Text>

          <Field
            label="Username"
            icon="person-outline"
            placeholder="e.g. jordan_23"
            autoCapitalize="none"
            autoCorrect={false}
            value={form.username}
            onChangeText={(text) => onChange('username', text)}
            onBlur={() => markTouched('username')}
            error={touched.username ? errors.username : null}
          />

          <Field
            label="Password"
            icon="lock-closed-outline"
            placeholder="At least 6 characters"
            secure
            isSecureVisible={showPassword}
            toggleSecure={() => setShowPassword((v) => !v)}
            value={form.password}
            onChangeText={(text) => onChange('password', text)}
            onBlur={() => markTouched('password')}
            error={touched.password ? errors.password : null}
          />

          <Field
            label="Email"
            icon="mail-outline"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={form.email}
            onChangeText={(text) => onChange('email', text)}
            onBlur={() => markTouched('email')}
            error={touched.email ? errors.email : null}
          />

          <Text style={styles.sectionTitle}>About you</Text>

          <Field
            label="Full name"
            icon="person-circle-outline"
           
            value={form.name}
            onChangeText={(text) => onChange('name', text)}
          />

          <SelectField
            label="Age"
            icon="calendar-outline"
            placeholder="Select your age"
            value={form.age}
            options={AGE_OPTIONS}
            onChange={(val) => onChange('age', val)}
          />

          <SelectField
            label="Degree"
            icon="ribbon-outline"
            placeholder="Select your degree"
            value={form.degree}
            options={DEGREE_OPTIONS}
            onChange={(val) => onChange('degree', val)}
          />
          {form.degree === 'Other' ? (
            <Field
              label="Please specify your degree"
              icon="create-outline"
              placeholder="Type your degree"
              value={form.degreeOther}
              onChangeText={(text) => onChange('degreeOther', text)}
            />
          ) : null}

          <Text style={styles.sectionTitle}>Your preparation</Text>

          <SelectField
            label="When did you start preparing?"
            icon="time-outline"
            placeholder="Select your preparation start Year"
            value={form.studyDuration}
            options={STUDY_DURATION_OPTIONS}
            onChange={(val) => onChange('studyDuration', val)}
          />

          <MultiSelectField
            label="Exams you're preparing for"
            icon="book-outline"
            placeholder="Select one or more exams"
            values={form.preparationExamples}
            options={EXAM_OPTIONS}
            onChange={(val) => onChange('preparationExamples', val)}
            helperText="e.g. TNPSC, SSC, UPSC — tap to select as many as apply."
          />
          {form.preparationExamples.includes('Other') ? (
            <Field
              label="Please specify the other exam"
              icon="create-outline"
              placeholder="Type the exam name"
              value={form.preparationOther}
              onChangeText={(text) => onChange('preparationOther', text)}
            />
          ) : null}

          {submitError ? (
            <View style={styles.submitErrorBox}>
              <Ionicons name="alert-circle-outline" size={16} color="#DC2626" />
              <Text style={styles.submitErrorText}>{submitError}</Text>
            </View>
          ) : null}

          <TouchableOpacity style={[styles.button, loading && styles.buttonDisabled]} onPress={handleRegister} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create account</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkButton} onPress={() => router.replace('/login')}>
            <Text style={styles.linkText}>
              Already have an account? <Text style={styles.linkTextBold}>Log in</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, backgroundColor: '#F4F6F8' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  logoCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 4, color: '#111827' },
  subtitle: { fontSize: 14, color: '#6B7280', marginBottom: 20 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 18,
    marginBottom: 10,
  },
  fieldWrapper: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
  },
  inputRowFocused: { borderColor: '#2563EB', backgroundColor: '#fff' },
  inputRowError: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  inputIcon: { marginRight: 8 },
  secureToggle: { paddingLeft: 8 },
  input: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827' },
  selectText: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827' },
  selectPlaceholder: { color: '#9CA3AF' },
  errorText: { marginTop: 6, fontSize: 12, color: '#DC2626' },
  helperText: { marginTop: 6, fontSize: 12, color: '#9CA3AF' },
  submitErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
    gap: 8,
  },
  submitErrorText: { color: '#DC2626', fontSize: 13, flex: 1 },
  button: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#2563EB',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  linkButton: { marginTop: 16, alignItems: 'center' },
  linkText: { color: '#6B7280', fontSize: 13 },
  linkTextBold: { color: '#2563EB', fontWeight: '700' },

  // Chips (multi-select display)
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  chipText: { color: '#2563EB', fontSize: 12, fontWeight: '600' },

  // Picker modal
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17, 24, 39, 0.4)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  modalDone: { fontSize: 15, fontWeight: '700', color: '#2563EB' },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  optionText: { fontSize: 15, color: '#111827' },
  optionEmptyCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
  },
});