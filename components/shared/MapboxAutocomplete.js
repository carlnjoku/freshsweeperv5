import React, { useState, useEffect, useRef } from 'react';

import {
  StyleSheet,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';

import axios from 'axios';
import { TextInput } from 'react-native-paper';

import { useTheme } from '../../theme';
import AppText from '../../ui/AppText';

const MapboxAutocomplete = ({
  label,
  accessToken,
  selected_address,
  onSelectAddress,
  handleError,
  initialValue,
}) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  const [query, setQuery] = useState(initialValue || '');
  const [predictions, setPredictions] = useState([]);

  const [apiState, setApiState] = useState({
    loading: false,
    error: null,
    showManual: false,
  });

  const [isFocused, setIsFocused] = useState(false);

  const requestController = useRef(null);
  const debounceTimer = useRef(null);
  const selectionRef = useRef(false);

  // Synchronize initial value with parent
  useEffect(() => {
    if (initialValue !== undefined) {
      setQuery(initialValue || '');
    }
  }, [initialValue]);

  // Cancel pending requests and timers when unmounting
  useEffect(() => {
    return () => {
      clearTimeout(debounceTimer.current);
      requestController.current?.abort();
    };
  }, []);

  // Fetch Mapbox address suggestions
  const fetchPredictions = async (input) => {
    if (!accessToken) {
      setApiState({
        loading: false,
        error: 'MISSING_TOKEN',
        showManual: true,
      });

      handleError?.('MISSING_TOKEN');
      return;
    }

    try {
      requestController.current?.abort();

      const controller = new AbortController();
      requestController.current = controller;

      const response = await axios.get(
        'https://api.mapbox.com/search/geocode/v6/forward',
        {
          params: {
            q: input,
            access_token: accessToken,
            autocomplete: true,
            types: 'address',
            limit: 5,
            language: 'en',
          },
          signal: controller.signal,
        }
      );

      const features = response.data.features || [];

      if (features.length > 0) {
        setPredictions(features);

        setApiState({
          loading: false,
          error: null,
          showManual: false,
        });

        handleError?.(null);
      } else {
        setPredictions([]);

        setApiState({
          loading: false,
          error: 'NO_RESULTS',
          showManual: true,
        });

        handleError?.('NO_RESULTS');
      }

    } catch (error) {
      if (
        error.name === 'CanceledError' ||
        error.code === 'ERR_CANCELED'
      ) {
        return;
      }

      console.error('Mapbox autocomplete error:', error.message);

      setPredictions([]);

      setApiState({
        loading: false,
        error: 'API_ERROR',
        showManual: true,
      });

      handleError?.('API_ERROR');
    }
  };

  // Debounced address search
  useEffect(() => {
    if (selectionRef.current) {
      selectionRef.current = false;
      return;
    }

    clearTimeout(debounceTimer.current);

    if (!query || query.trim().length < 3 || !isFocused) {
      setPredictions([]);

      setApiState((previous) => ({
        ...previous,
        loading: false,
        error: null,
      }));

      return;
    }

    setApiState((previous) => ({
      ...previous,
      loading: true,
      error: null,
      showManual: false,
    }));

    debounceTimer.current = setTimeout(() => {
      fetchPredictions(query.trim());
    }, 450);

    return () => {
      clearTimeout(debounceTimer.current);
    };
  }, [query, isFocused]);

  // Select an address suggestion
  const selectPrediction = (item) => {
    const properties = item.properties || {};

    const address =
      properties.full_address ||
      [
        properties.name,
        properties.place_formatted,
      ].filter(Boolean).join(', ');

    if (!address) {
      return;
    }

    selectionRef.current = true;

    setQuery(address);
    setPredictions([]);

    setApiState({
      loading: false,
      error: null,
      showManual: false,
    });

    requestController.current?.abort();

    setIsFocused(false);

    // Parent performs permanent geocoding
    selected_address?.(address);
    onSelectAddress?.(address);
  };

  // Manual address entry
  const handleManualChange = (text) => {
    setQuery(text);

    selected_address?.(text);

    if (text.length > 0) {
      handleError?.(null);
    }
  };

  // Clear input
  const handleClear = () => {
    selectionRef.current = true;

    clearTimeout(debounceTimer.current);
    requestController.current?.abort();

    setQuery('');
    setPredictions([]);

    setApiState({
      loading: false,
      error: null,
      showManual: false,
    });

    selected_address?.('');
    handleError?.(null);

    setIsFocused(false);
  };

  const handleFocus = () => {
    setIsFocused(true);
    handleError?.(null, 'location');
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const getErrorMessage = () => {
    const messages = {
      NO_RESULTS: 'Address not found — please enter manually',
      API_ERROR: 'Address lookup unavailable — enter manually',
      MISSING_TOKEN: 'Address service configuration error',
    };

    return (
      messages[apiState.error] ||
      'Address lookup failed — enter manually'
    );
  };

  // Render suggestion
  const renderPrediction = ({ item }) => {
    const properties = item.properties || {};

    const address =
      properties.full_address ||
      [
        properties.name,
        properties.place_formatted,
      ].filter(Boolean).join(', ');

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => selectPrediction(item)}
        style={styles.predictionItem}
      >
        <AppText
          variant="body"
          style={styles.predictionText}
        >
          {address}
        </AppText>
      </TouchableOpacity>
    );
  };

  const renderInput = (manual = false) => (
    <TextInput
      placeholder={
        manual ? 'Enter address manually' : label
      }
      label={label}
      mode="outlined"
      multiline
      value={query}
      onChangeText={
        manual ? handleManualChange : setQuery
      }
      onFocus={handleFocus}
      onBlur={handleBlur}
      textColor={theme.input.text}
      placeholderTextColor={theme.input.placeholder}
      outlineColor={theme.input.border}
      activeOutlineColor={theme.input.focus}
      cursorColor={theme.brand.primary}
      selectionColor={theme.brand.primary}
      theme={{
        roundness: 16,
        colors: {
          primary: theme.input.focus,
          outline: theme.input.border,
          background: theme.input.background,
          onSurfaceVariant: theme.input.placeholder,
        },
      }}
      style={manual ? styles.manualInput : styles.input}
      right={
        isFocused && query.length > 0 ? (
          <TextInput.Icon
            icon="close-circle"
            onPress={handleClear}
            color={theme.icon.muted}
          />
        ) : null
      }
    />
  );

  return (
    <View style={styles.container}>
      {renderInput()}

      {apiState.loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="small"
            color={theme.brand.primary}
          />

          <AppText
            variant="caption"
            style={styles.loadingText}
          >
            Searching addresses...
          </AppText>
        </View>
      )}

      {!apiState.loading && predictions.length > 0 && (
        <View style={styles.predictionsContainer}>
          {/* <FlatList
            data={predictions}
            keyExtractor={(item) => item.id}
            renderItem={renderPrediction}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          /> */}

          <View>
            {predictions.map((item) => (
              <React.Fragment key={item.id}>
                {renderPrediction({ item })}
              </React.Fragment>
            ))}
          </View>

          <AppText
            variant="caption"
            style={styles.attribution}
          >
            © Mapbox
          </AppText>
        </View>
      )}

      {apiState.showManual && (
        <View style={styles.manualContainer}>
          <View style={styles.manualHeader}>
            <AppText
              variant="caption"
              style={styles.manualTitle}
            >
              Enter address manually
            </AppText>

            <AppText
              variant="caption"
              style={styles.manualSubtitle}
            >
              We couldn't find your address automatically.
            </AppText>
          </View>

          {renderInput(true)}

          {apiState.error && (
            <View style={styles.errorContainer}>
              <AppText
                variant="caption"
                style={styles.errorText}
              >
                {getErrorMessage()}
              </AppText>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },

    input: {
      marginTop: 10,
      marginBottom: 0,
      backgroundColor: theme.input.background,
      fontSize: 14,
      minHeight: 56,
    },

    manualInput: {
      marginTop: 8,
      marginBottom: 0,
      backgroundColor: theme.input.background,
      fontSize: 14,
      minHeight: 56,
    },

    loadingContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 4,
      gap: 8,
    },

    loadingText: {
      color: theme.text.muted,
    },

    predictionsContainer: {
      marginTop: 6,
      borderWidth: 1,
      borderColor: theme.border.default,
      borderRadius: 12,
      backgroundColor: theme.surface.elevated,
      overflow: 'hidden',
      maxHeight: 220,
    },

    predictionItem: {
      paddingVertical: 13,
      paddingHorizontal: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
      backgroundColor: theme.surface.elevated,
    },

    predictionText: {
      color: theme.text.primary,
      fontSize: 14,
      lineHeight: 20,
    },

    attribution: {
      textAlign: 'right',
      paddingHorizontal: 8,
      paddingVertical: 4,
      color: theme.text.muted,
      fontSize: 10,
    },

    manualContainer: {
      marginTop: 12,
      padding: 12,
      borderRadius: 14,
      backgroundColor: theme.background.sunken,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    manualHeader: {
      marginBottom: 2,
    },

    manualTitle: {
      color: theme.text.primary,
      fontWeight: '600',
      marginBottom: 2,
    },

    manualSubtitle: {
      color: theme.text.muted,
      lineHeight: 17,
    },

    errorContainer: {
      marginTop: 7,
      paddingHorizontal: 2,
    },

    errorText: {
      color: theme.status.error,
      lineHeight: 17,
    },
  });

export default MapboxAutocomplete;