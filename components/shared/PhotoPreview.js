import React, { useMemo, useState } from 'react';
import {
  View,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/Entypo';
import Modal from 'react-native-modal';
import ImageViewer from 'react-native-image-zoom-viewer';
import { tSafe } from '../../utils/tSafe';

const { width, height } = Dimensions.get('window');

const PhotoPreview = ({ checklist }) => {
  const [visible, setVisible] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [currentImages, setCurrentImages] = useState([]);

  /*
   * Normalise the checklist into a list of room categories:
   *
   *   [{ category, tasks: [], photos: [] }, ...]
   *
   * Handles these shapes (any of which a caller may pass):
   *
   *   1. Full wrapper:
   *        { details: { bedroom_1: {...} }, price, rooms, extras }
   *
   *   2. Categories map:
   *        { bedroom_1: { tasks, photos }, kitchen_1: {...} }
   *
   *   3. null / undefined / non-object → empty list
   *
   * Entries that don't have an array `tasks` or an array `photos`
   * (e.g. `price`, `rooms`, `extras`) are silently dropped.
   */
  const categories = useMemo(() => {
    if (!checklist || typeof checklist !== 'object') {
      return [];
    }

    const source =
      checklist.details &&
      typeof checklist.details === 'object'
        ? checklist.details
        : checklist;

    return Object.entries(source)
      .map(([category, data]) => {
        if (!data || typeof data !== 'object') return null;
        if (Array.isArray(data)) return null;

        const tasks = Array.isArray(data.tasks)
          ? data.tasks
          : [];

        const photos = Array.isArray(data.photos)
          ? data.photos
          : [];

        // Skip non-category entries (price, rooms, extras, etc.)
        if (tasks.length === 0 && photos.length === 0) {
          return null;
        }

        return { category, tasks, photos };
      })
      .filter(Boolean);
  }, [checklist]);

  const openImageViewer = (images, index) => {
    const safeImages = Array.isArray(images) ? images : [];

    const formattedImages = safeImages
      .filter((photo) => photo && photo.img_url)
      .map((photo) => ({ url: photo.img_url }));

    setCurrentImages(formattedImages);
    setCurrentImageIndex(index);
    setVisible(true);
  };

  if (categories.length === 0) {
    return (
      <View style={styles.photoContainer}>
        <View style={styles.emptyContainer}>
          <Icon
            name="images"
            size={32}
            color="#9CA3AF"
          />

          <Text style={styles.emptyText}>
            {tSafe(
              'no_photos_available',
              'No photos available'
            )}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.photoContainer}>
      <ScrollView>
        {categories.map(({ category, tasks, photos }) => {
          const midpoint = Math.ceil(tasks.length / 2);

          const firstColumnTasks = tasks.slice(0, midpoint);
          const secondColumnTasks = tasks.slice(midpoint);

          return (
            <View
              key={category}
              style={{ marginBottom: 20 }}
            >
              <Text style={styles.categoryText}>
                {String(category).replace(/_/g, ' ')}
              </Text>

              {photos.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                >
                  {photos.map((photo, index) => (
                    <TouchableOpacity
                      key={
                        photo?._id ||
                        photo?.img_url ||
                        index
                      }
                      onPress={() =>
                        openImageViewer(photos, index)
                      }
                    >
                      <Image
                        source={{ uri: photo?.img_url }}
                        style={styles.photo}
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {tasks.length > 0 && (
                <View style={styles.taskContainer}>
                  <View style={styles.taskColumn}>
                    {firstColumnTasks.map((task) => (
                      <Text
                        key={task.id}
                        style={styles.taskText}
                      >
                        <Icon
                          name="dot-single"
                          size={16}
                          color="gray"
                        />{' '}
                        {task.label}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.taskColumn}>
                    {secondColumnTasks.map((task) => (
                      <Text
                        key={task.id}
                        style={styles.taskText}
                      >
                        <Icon
                          name="dot-single"
                          size={16}
                          color="gray"
                        />{' '}
                        {task.label}
                      </Text>
                    ))}
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      <Modal
        isVisible={visible}
        style={styles.fullScreenModal}
        onBackdropPress={() => setVisible(false)}
      >
        <ImageViewer
          imageUrls={currentImages}
          index={currentImageIndex}
          onClick={() => setVisible(false)}
          enableSwipeDown
          onSwipeDown={() => setVisible(false)}
          backgroundColor="black"
        />
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  photoContainer: {
    flexDirection: 'column',
    marginTop: 10,
  },

  categoryText: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
    textTransform: 'capitalize',
  },

  photo: {
    width: 80,
    height: 80,
    borderRadius: 5,
    marginRight: 10,
  },

  taskContainer: {
    flexDirection: 'row',
    marginTop: 10,
  },

  taskColumn: {
    flex: 1,
    paddingHorizontal: 5,
  },

  taskText: {
    fontSize: 12,
    color: 'gray',
  },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 25,
    marginHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },

  emptyText: {
    marginTop: 8,
    fontSize: 13,
    color: '#6B7280',
  },

  fullScreenModal: {
    margin: 0,
  },
});

export default PhotoPreview;





// import React, {useState} from 'react';
// import { View, Image, StyleSheet, Text, TouchableOpacity, ScrollView, Dimensions } from 'react-native';
// import Icon from 'react-native-vector-icons/Entypo';
// import Modal from 'react-native-modal';
// import ImageViewer from 'react-native-image-zoom-viewer';

// // import Icon from 'react-native-vector-icons/Entypo';

// const { width, height } = Dimensions.get('window');

// const PhotoPreview = ({ checklist }) => {
//   const [visible, setVisible] = React.useState(false);
//   const [selectedPhoto, setSelectedPhoto] = React.useState([]);
//   const [currentImageIndex, setCurrentImageIndex] = useState(0);
//   const [currentImages, setCurrentImages] = useState([]);


//   // Open modal and set images for the selected task title
//   const openImageViewer = (images, index) => {
//     const formattedImages = images.map(photo => ({ url: photo.img_url }));
//     setCurrentImages(formattedImages);
//     setCurrentImageIndex(index);
//     setVisible(true);
//   };

//   return (
//     <View style={styles.photoContainer}>
//       <ScrollView>
//         {Object.entries(checklist).map(([category, data]) => {
//           const midpoint = Math.ceil(data.tasks.length / 2);
//           const firstColumnTasks = data.tasks.slice(0, midpoint);
//           const secondColumnTasks = data.tasks.slice(midpoint);

//           return (
//             <View key={category} style={{ marginBottom: 20 }}>
//               <Text style={styles.categoryText}>{category}</Text>

//               <ScrollView horizontal showsHorizontalScrollIndicator={false}>
//                 {data.photos.map((photo, index) => (
//                   <TouchableOpacity key={index} 
//                     // onPress={() => openPhoto(photo.img_url)}
//                     onPress={() => openImageViewer(checklist[category]["photos"], index)}
//                   >
//                     <Image source={{ uri: photo.img_url }} style={styles.photo} />
//                   </TouchableOpacity>
//                 ))}
//               </ScrollView>

//               <View style={styles.taskContainer}>
//                 <View style={styles.taskColumn}>
//                   {firstColumnTasks.map(task => (
//                     <Text key={task.id} style={styles.taskText}>
//                       <Icon name="dot-single" size={16} color="gray" /> {task.label}
//                     </Text>
//                   ))}
//                 </View>

//                 <View style={styles.taskColumn}>
//                   {secondColumnTasks.map(task => (
//                     <Text key={task.id} style={styles.taskText}>
//                       <Icon name="dot-single" size={16} color="gray" /> {task.label}
//                     </Text>
//                   ))}
//                 </View>
//               </View>
//             </View>
//           );
//         })}
//       </ScrollView>

      

//       <Modal
//           isVisible={visible}
//           style={styles.fullScreenModal}
//           onBackdropPress={() => setVisible(false)}
//         >
//           {/* <View style={styles.imageViewerContainer}> */}
//           <ImageViewer
//             imageUrls={currentImages}
//             index={currentImageIndex}
//             onClick={() => setVisible(false)}
//             enableSwipeDown
//             onSwipeDown={() => setVisible(false)}
//             backgroundColor="black"
//           />
          
//         </Modal>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   photoContainer: {
//     flexDirection: 'column',
//     marginTop: 10,
//   },
//   categoryText: {
//     fontSize: 14,
//     fontWeight: 'bold',
//     marginBottom: 10,
//   },
//   photo: {
//     width: 80,
//     height: 80,
//     borderRadius: 5,
//     marginRight: 10,
//   },
//   taskContainer: {
//     flexDirection: 'row',
//     marginTop: 10,
//   },
//   taskColumn: {
//     flex: 1,
//     paddingHorizontal: 5,
//   },
//   taskText: {
//     fontSize: 12,
//     color: 'gray',
//   },
//   modal: {
//     margin: 0,
//     justifyContent: 'flex-end',
//   },
//   modalContent: {
//     width: width,
//     height: height * 0.5,
//     backgroundColor: 'white',
//     borderTopLeftRadius: 10,
//     borderTopRightRadius: 10,
//     padding: 20,
//     alignItems: 'center',
//   },
//   closeIcon: {
//     right: 0,
//   },
//   modal_header: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     width: '100%',
//     paddingBottom: 10,
//   },
// });

// export default PhotoPreview;